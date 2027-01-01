// ════════════════════════════════════════════════════════════════════
//  outils/carnet.mjs — le harnais du carnet de bord
//
//  Ce qu'il monte : la page `pages/carnet.html` SERVIE À SON ADRESSE
//  RÉELLE, `https://mysteryinrhode.forumactif.com/h17-mon-carnet`, avec
//  le vrai paquet `js/carnet.js`, les vraies feuilles et les vraies
//  données du dépôt. Seul l'appel à Supabase est joué par le décor —
//  c'est la seule chose qu'on ne peut pas servir depuis des fichiers.
//
//  POURQUOI L'ADRESSE RÉELLE. `contraste.mjs` l'a appris le 2 novembre
//  sur les annexes : servir la page sur `about:blank` cachait deux
//  vrais défauts de thème sombre, parce que les règles qui dépendent de
//  l'origine ne s'appliquaient pas. Une page servie ailleurs qu'où elle
//  vit ne teste qu'elle-même.
//
//  ── CE QUE CE HARNAIS GARDE, ET QUI NE SE VOIT PAS AUTREMENT ────────
//
//  1. **Un seul appel, et aucun en changeant d'onglet.** C'est LA
//     contrainte de la note 371:707, et elle est invisible à l'œil :
//     une page qui refait une requête par onglet marche très bien et
//     coûte six fois plus.
//  2. **Sans clé, aucune requête.** Une page qui appellerait quand
//     même enverrait une clé vide à chaque ouverture.
//  3. **Un refus parle français.** `CLE_INVALIDE` dans une page de jeu
//     ne veut rien dire pour la joueuse qui vient de coller sa clé.
//  4. **La clé n'est gardée qu'après avoir servi.** Sinon une clé
//     fausse s'installe et la page rouvre sur la même erreur.
//  5. **Rien ne se clique qui modifie les données.** Le carnet montre.
// ════════════════════════════════════════════════════════════════════

import { mkdirSync, readdirSync, readFileSync } from "node:fs";
import { chromium } from "npm:playwright@1.56.0";
import { ouvrirChromium } from "./chromium.mjs";
import { nomDuGeste } from "../src/navigateur/usage.ts";
import { gesteConnu } from "../src/navigateur/usage-lecture.ts";
import { ficheVide, publier } from "../src/navigateur/fiche.ts";

const R = new URL("..", import.meta.url).pathname;

//  Le nombre d'espèces du Pokédex, LU et non écrit : il a changé deux
//  fois (734 → 933 → 955) et chaque fois il était en dur quelque part.
//  DES ESPÈCES, PAS DES FORMES, depuis le 29 décembre : un Rattata
//  d'Alola est un Rattata.
const AU_DEX = new Set(
  JSON.parse(
    Deno.readTextFileSync(new URL("../data/pokedex-carnet.json", import.meta.url)),
  ).especes.map((e) => e.espece ?? e.id),
).size;
const ADRESSE = "https://mysteryinrhode.forumactif.com/h17-mon-carnet";
const BASE = "https://by-teenspirit.github.io/wild-mystery/";

//  ── LA RECHERCHE DE CHROMIUM VIT DANS `chromium.mjs` ───────────────
//
//  Il y avait ici une copie de la liste des chemins — la trente et
//  unième, celle que `outils/chromium.mjs` était venu remplacer le
//  23 novembre et que ce fichier n'avait jamais adoptée. Elle portait
//  le même défaut : `/root/.cache/ms-playwright`, alors que sur un
//  coureur GitHub `$HOME` vaut `/home/runner`.
//
//  Résultat au passage 78 : « Aucun Chromium trouvé », avec son
//  message à elle, juste après l'étape qui venait de l'installer.
//
//  UNE LISTE RECOPIÉE EST UNE LISTE QU'ON NE MET À JOUR NULLE PART —
//  et celle-là le prouvait deux semaines après qu'on l'ait écrit.

/*  LA RÉPONSE DE `carnet()`, dans la forme exacte que la migration
    0019 rend. Les identifiants d'espèce sont réels — Onix, Pikachu,
    Carapuce — parce que la page va chercher leurs noms dans le vrai
    `especes.json` : avec des numéros inventés, la colonne des noms
    serait vide et le harnais ne le verrait pas.

    UN POKÉMON EN PENSION QUI GARDE SA PLACE, et un en boîte : les deux
    cas que `equipeAffichee` doit traiter différemment, et qui se
    ressemblent assez pour qu'une inversion passe inaperçue. */
const CARNET = {
  dresseur: {
    joueurId: "eeee0000-0000-0000-0000-000000000001",
    //  LE MÊME QUE `MEMBRE.id`. Il disait 4 pendant que le harnais
    //  demandait le carnet de l'utilisateur 42 : la réponse d'essai
    //  décrivait quelqu'un d'autre que celui qu'on allait chercher.
    //  Rien ne comparait les deux, alors rien ne criait — jusqu'au
    //  jour où un contrôle en a eu besoin.
    forumUserId: 42,
    pseudo: "Eliott Vanner",
    groupe: "hardi",
    //  L'AVATAR DE LA 0084, et c'est une adresse du dépôt plutôt qu'un
    //  `https://exemple.test/` : le harnais vérifie que l'image est
    //  posée, et une adresse morte ferait passer le contrôle tout en
    //  laissant un cadre vide à l'écran.
    avatar: `${BASE}assets/sprites-figes/forum/359.png`,
    palier: 2,
    pokedollars: 1240,
    //  QUINZE BOÎTES (0119). Le carnet rend le nombre depuis cette
    //  migration ; le gabarit en portait trois, écrits à la main.
    boites: 15,
    lieLe: "2026-06-12T09:00:00Z",
  },
  pokemon: [
    {
      id: "p1",
      especeId: 95,
      surnom: null,
      niveau: 26,
      xp: 7440,
      sexe: "M",
      obscur: false,
      etoiles: null,
      emplacement: "equipe",
      boite: 0,
      place: 1,
      captureLe: "2026-06-14T10:00:00Z",
      captureDans: 34,
      enPension: false,
      //  ── LES TROIS LISTES DE LA 0091 ─────────────────────────────
      //
      //  CELUI-CI A SES QUATRE CASES PRISES et une capacité qui
      //  attend : c'est le cas qui compte, parce que c'est le seul
      //  où l'écran doit faire choisir plutôt que poser. Les CT du
      //  sac sont là aussi, pour que le bloc entier se mesure.
      capacites: [
        {
          position: 1,
          id: 33,
          nom: "Charge",
          type: "normal",
          puissance: 40,
          pp: 35,
          precision: 100,
          categorie: "physique",
        },
        {
          position: 2,
          id: 84,
          nom: "Éclair",
          type: "electrik",
          puissance: 40,
          pp: 30,
          precision: 100,
          categorie: "speciale",
        },
        {
          position: 3,
          id: 98,
          nom: "Vive-Attaque",
          type: "normal",
          puissance: 40,
          pp: 30,
          precision: 100,
          categorie: "physique",
        },
        {
          position: 4,
          id: 182,
          nom: "Abri",
          type: "normal",
          puissance: 0,
          pp: 10,
          precision: 0,
          categorie: "statut",
        },
      ],
      enAttente: [
        {
          id: 87,
          nom: "Fatal-Foudre",
          type: "electrik",
          puissance: 110,
          pp: 10,
          precision: 70,
          categorie: "speciale",
          niveau: 36,
          proposeLe: "2026-11-30T10:00:00Z",
        },
      ],
      ctPossibles: [
        { numero: 2, capaciteId: 6, nom: "Jackpot", type: "normal", puissance: 40 },
        { numero: 24, capaciteId: 173, nom: "Ronflement", type: "normal", puissance: 50 },
      ],
    },
    {
      id: "p2",
      especeId: 25,
      surnom: "Pika",
      niveau: 24,
      xp: 5000,
      sexe: "F",
      obscur: false,
      etoiles: null,
      emplacement: "equipe",
      boite: 0,
      place: 2,
      captureLe: "2026-07-01T10:00:00Z",
      captureDans: 36,
      enPension: true,
    },
    {
      id: "p3",
      especeId: 7,
      surnom: null,
      niveau: 21,
      xp: 3000,
      sexe: "M",
      obscur: true,
      etoiles: 2,
      emplacement: "equipe",
      boite: 0,
      place: 4,
      captureLe: "2026-08-02T10:00:00Z",
      captureDans: 32,
      enPension: false,
      //  DEUX CASES SEULEMENT, et aucune CT : l'écran doit montrer
      //  deux cases libres et NE PAS afficher le rayon des CT.
      capacites: [
        {
          position: 1,
          id: 52,
          nom: "Flammèche",
          type: "feu",
          puissance: 40,
          pp: 25,
          precision: 100,
          categorie: "speciale",
        },
        {
          position: 3,
          id: 10,
          nom: "Griffe",
          type: "normal",
          puissance: 40,
          pp: 35,
          precision: 100,
          categorie: "physique",
        },
      ],
      enAttente: [],
      ctPossibles: [],
    },
    {
      id: "p4",
      especeId: 562,
      surnom: "EnBoite",
      niveau: 9,
      xp: 100,
      sexe: null,
      obscur: false,
      etoiles: null,
      emplacement: "boite",
      boite: 2,
      place: 5,
      captureLe: "2026-08-20T10:00:00Z",
      captureDans: 36,
      enPension: false,
    },
  ],
  pension: [{
    id: "s1",
    pokemonId: "p2",
    gerantId: null,
    deposeLe: "2026-10-12T10:00:00Z",
    niveauAuDepot: 22,
    tarif: 500,
  }],
  badges: [
    { arene: "Arène Feu", obtenuLe: "2026-08-12T10:00:00Z" },
    { arene: "Arène Plante", obtenuLe: "2026-09-03T10:00:00Z" },
    { arene: "Colosseum de Rhode", obtenuLe: "2026-09-20T10:00:00Z" },
  ],
  sac: [
    { objetId: 990001, quantite: 4 },
    { objetId: 990002, quantite: 5 },
    { objetId: 990020, quantite: 3 },
    //  ── UNE CT DANS LE SAC (3 décembre) ──────────────────────────
    //
    //  992002, c'est la CT02 : 992000 + le numéro. Elle est dans les
    //  `ctPossibles` de p1 plus haut, donc la fiche doit proposer de
    //  la lui apprendre.
    //
    //  ET ELLE N'EST PAS DANS `objets.json` : son nom vient de
    //  `ct.json`, que le carnet lit depuis aujourd'hui. Sans ça elle
    //  tombait dans « Pas encore au catalogue », sous son numéro.
    { objetId: 992002, quantite: 1 },
  ],
  //  ── CE QUE LES SUJETS OUVERTS ENGAGENT (0146, 23 décembre) ──────
  //
  //  Six Poké Balls engagées pour quatre dans le sac : il en manquera
  //  deux. Une Potion engagée une fois, pour cinq : rien à signaler
  //  sur sa case. Dans le carnet lui-même — un seul appel au chargement.
  engagements: {
    objets: [
      {
        objetId: 990001,
        enSac: 4,
        engage: 6,
        sujets: [
          { sujetId: 1040, quantite: 4, titre: "Au sommet du Mont", zone: "Mont Bataille" },
          { sujetId: 1052, quantite: 2, titre: "", zone: "Forêt d'Émeraude" },
        ],
      },
      {
        objetId: 990002,
        enSac: 5,
        engage: 1,
        sujets: [
          { sujetId: 1040, quantite: 1, titre: "Au sommet du Mont", zone: "Mont Bataille" },
        ],
      },
    ],
  },
  pokedex: [
    {
      especeId: 562,
      croiseLe: "2026-06-14T10:00:00Z",
      attrapeLe: "2026-06-20T10:00:00Z",
      fois: 3,
    },
    { especeId: 557, croiseLe: "2026-07-01T10:00:00Z", attrapeLe: null, fois: 0 },
    {
      especeId: 95,
      croiseLe: "2026-06-14T10:00:00Z",
      attrapeLe: "2026-06-14T10:00:00Z",
      fois: 1,
    },
  ],
  //  ── CE QUI A REÇU UNE RÉPONSE (0109) ─────────────────────────────
  //
  //  La base a déjà écarté ce qu'elle savait écarter : un sujet où
  //  personne n'a écrit, un RP rangé en pause. Ce qui descend ici est
  //  donc ce que le bloc doit trier avec le pseudo du jour — y compris
  //  le dernier, qui est de la personne elle-même.
  reponses: [
    {
      sujetId: 1028,
      titre: "La brume ne lève pas",
      forumId: 12,
      dernierLe: "2026-12-06T09:00:00Z",
      dernierAuteur: "Erin Kavanagh",
      dernierMessage: 15900,
      etat: "en-cours",
    },
    {
      sujetId: 1099,
      titre: "Les liens d'Eliott",
      forumId: 78,
      dernierLe: "2026-12-07T09:00:00Z",
      dernierAuteur: "Ekko",
      dernierMessage: 15910,
      etat: "solo",
    },
    {
      sujetId: 1100,
      titre: "Celui où j'ai écrit en dernier",
      forumId: 12,
      dernierLe: "2026-12-05T09:00:00Z",
      dernierAuteur: "Eliott Vanner",
      dernierMessage: 15920,
      etat: "en-cours",
    },
  ],
  dernierJet: {
    messageId: 15001,
    sujetId: 976,
    type: "rencontre",
    charge: { especeId: 562 },
    code: "7F3A-9C21-B4E8-05D7",
    creeLe: "2026-09-30T21:14:00Z",
  },
};

const nav = await ouvrirChromium(chromium);
const soucis = [];

function dire(nom, ok, detail = "") {
  console.log(`  ${ok ? "ok  " : "DÉFAUT"} ${nom}${detail === "" ? "" : " — " + detail}`);
  if (!ok) soucis.push(nom + (detail === "" ? "" : " — " + detail));
}

console.log("\n── le carnet de bord ──");

/*  LA PAGE EST SERVIE TELLE QU'ELLE SERA COLLÉE, avec ses adresses
    absolues vers GitHub Pages — on les détourne vers les fichiers du
    dépôt, on ne les réécrit pas. Une page dont on aurait corrigé les
    adresses pour le harnais ne serait plus la page qu'on colle. */

//  ── LA PAGE DE PROFIL EST SERVIE PAR LE DÉCOR ─────────────────────
//
//  C'est tout le mécanisme : `/h17-mon-carnet` n'a pas d'en-tête de
//  forum, donc pas de `_userdata`, et la page va chercher DEUX choses
//  sur la page d'édition de profil du membre — son numéro de compte et
//  sa clé de liaison, que le staff y a posée.
//
//  LE PROFIL NE SERT PLUS QU'À DIRE QUI REGARDE. La clé du champ a
//  vécu huit heures : depuis la 0029 la preuve vient de Supabase Auth,
//  parce qu'un champ réservé au staff n'apparaît pas sur la page de son
//  propriétaire — mesuré le 3 novembre en compte de test, seize champs
//  au lieu de vingt-et-un.
//
//  On garde la forme réelle du formulaire quand même : la page y lit
//  `_userdata`, et c'est ce que Forumactif sert.
function pageDeProfil({ compte }) {
  const tete = compte === "invite"
    ? '_userdata["session_logged_in"] = 0;_userdata["username"] = "Anonymous";' +
      '_userdata["user_id"] = -1;'
    : '_userdata["session_logged_in"] = 1;' +
      `_userdata["username"] = "${compte.pseudo}";` +
      `_userdata["user_id"] = ${compte.id};`;

  const champs = compte === "invite" ? "" : `
    <form method="post"><div class="panel"><div class="inner"><fieldset><dl>
      <dt>Pseudo :</dt>
      <dd><input class="inputbox" type="text" name="profile_field_13_8" value="Callista" /></dd>
      <dt>Discord * :</dt>
      <dd><input class="inputbox" type="text" name="profile_field_13_1" value="callidesign" /></dd>
    </dl></fieldset></div></div></form>`;

  return `<html><head><script>var _userdata = new Object();${tete}</script></head>` +
    `<body>${champs}</body></html>`;
}

const MEMBRE = { id: 42, pseudo: "Eliott Vanner" };

//  LES JETONS DU DÉCOR. Ce ne sont pas des JWT : la page ne les lit pas,
//  elle les recopie dans un en-tête. Ce qui est mesuré est le TRAJET.
const JETON = "jeton-de-decor";
const JETON_NEUF = "jeton-rafraichi";
const RAFRAICHIR = "rafraichir-de-decor";

/*  LE RETOUR DU MAIL, dans la forme du flot implicite de Supabase. */
const RETOUR_OK = `#access_token=${JETON}&expires_in=3600` +
  `&refresh_token=${RAFRAICHIR}&token_type=bearer&type=magiclink`;
const RETOUR_MORT = "#error=access_denied&error_code=otp_expired";

/** Ce que `mon_avancement` rend (0179), pour Eliott. */
const AVANCEMENT = {
  //  LE PALIER SUIVANT (0185), pour un Hardi du palier 1.
  palier: {
    palier: 1,
    vers: 2,
    groupe: "hardi",
    auPlusTot: "2027-02-14T10:00:00+00:00",
    coupDePouce: "2027-08-14T10:00:00+00:00",
    faits: 3,
    total: 10,
    ouvre: false,
    objectifs: [
      ["c2-reponses", "Écrire 15 réponses de RP de 300 mots", "commun", 9, 15, false],
      ["c2-especes", "Croiser 6 espèces différentes", "commun", 6, 6, true],
      ["c2-lieux", "Écrire dans 4 lieux différents, zones ou villes", "commun", 3, 4, false],
      ["c2-partenaires", "Jouer avec 3 personnes différentes", "commun", 3, 3, true],
      ["hardi-2-q1", "Fouiller 5 fois", "groupe", 2, 5, false],
      ["hardi-2-q2", "Revenir 2 fois dans la même zone", "groupe", 1, 2, false],
      ["hardi-2-q3", "Croiser 4 espèces dans une même zone", "groupe", 3, 4, false],
      ["hardi-2-q4", "Gagner un combat", "groupe", 0, 1, false],
      ["mission-2-1", "Mission 1, donnée par le staff", "mission", null, null, true],
      ["mission-2-2", "Mission 2, donnée par le staff", "mission", null, null, false],
    ].map(([clef, titre, genre, vaut, seuil, fait]) => ({
      clef,
      titre,
      genre,
      vaut,
      seuil,
      fait,
    })),
  },
  stats: {
    rpClotures: 8,
    rpAPlusieurs: 6,
    partenaires: 4,
    memeZone: 3,
    zones: 5,
    zonesEnTout: 17,
    fouilles: 9,
    morceaux: 2,
    captures: 11,
    chromatiques: 0,
    typesEnEquipe: 4,
    pensions: 1,
    combatsGagnes: 14,
    duelsGagnes: 2,
    koEncaisses: 3,
    depenses: 12860,
  },
  mesures: {
    especes_attrapees: 11,
    badges: 3,
    rp_clotures: 8,
    partenaires: 4,
    messages_forum: 143,
    pokemon_niveau_30: 0,
    formes_ailleurs: 0,
    zones_palier_1: 4,
    zones_palier_2: 1,
    zones_palier_3: 0,
    villes: 3,
    evenements: 2,
    type_eau: 2,
    type_normal: 3,
    type_feu: 0,
  },
  obtenues: [
    { slug: "ca-va-chauffer", le: "2026-12-20" },
    { slug: "collectionneur-en-herbe", le: "2026-12-02" },
    { slug: "combattant-aguerri", le: "2026-11-28" },
    { slug: "petit-collectionneur", le: "2026-11-20" },
    { slug: "premiers-pas", le: "2026-11-19" },
    { slug: "premiere-victoire", le: "2026-11-18" },
    { slug: "engage-dans-la-vie-active", le: "2026-10-31" },
    { slug: "premiers-echanges", le: "2026-10-20" },
    { slug: "moulin-a-paroles", le: "2026-10-30" },
  ],
  lieux: [
    { groupe: "palier-1", nom: "Steppes Arides", visite: true },
    { groupe: "palier-1", nom: "Lande Broussailleuse", visite: false },
    { groupe: "palier-2", nom: "Canyon Lekro", visite: true },
    { groupe: "palier-3", nom: "Océan Mystérieux", visite: false },
    { groupe: "ville", nom: "Phenacit", visite: true },
  ],
  evenements: [{ nom: "Halloween", jour: "2026-10-31" }],
};

async function monter(
  {
    /*  ── UNE COPIE PAR MONTAGE, ET PAS LE DÉCOR LUI-MÊME ───────

        `CARNET` est une constante de module : tous les montages la
        partageaient. Tant qu'aucun décor n'écrivait dedans, ça ne se
        voyait pas.

        LE DÉCOR DES CAPACITÉS ÉCRIT (15 décembre) : il retire la
        capacité qu'on oublie, pour que la relecture qui suit montre le
        résultat. Le bloc d'oubli a donc amputé le pokémon pour TOUS
        les blocs suivants — et celui du déplacement a cliqué sur une
        « Case libre » en croyant prendre une attaque. Cinq contrôles
        rouges, dans un code qui marchait.

        `structuredClone` À CHAQUE APPEL : une valeur par défaut est
        évaluée à chaque montage, donc chacun repart du décor intact. */
    reponse = structuredClone(CARNET),
    compte = MEMBRE,
    laissez = "bon",
    fragment = "",
    forumMuet = false,
    refus = null,
    otp = "ok",
    rafraichissement = "ok",
    script = "neuf",
    valideeApres = false,
    autreAdresse = null,
    //  CE QUE RÉPOND `ma_validation` (0206) : "en-attente",
    //  "sans-presentation", "validee". `undefined` : la fonction
    //  n'existe pas encore dans la base, comme avant la migration.
    validation = undefined,
    brouillons = [],
    blocs = [],
    ecriture = "ok",
    fiche = {},
    //  ── 0168 : le journal, la recherche de membres, la présentation ──
    lesPages = [],
    lesMembres = [
      { forum_user_id: 91, pseudo: "Noor Halim", avatar: "https://exemple.test/noor.png" },
      { forum_user_id: 92, pseudo: "Nolan Price", avatar: "" },
    ],
    maPresentation = null,
    //  L'ARBRE (0209) : ce que `mon_arbre` rend, et les propositions.
    monArbre = { montre: true, personnes: [] },
    propositionsDArbre = [],
    lesLiens = [],
    lesRp = [],
    //  ── 0173 : les RP sans sujet et les visages ──────────────────
    lesProjets = [],
    lesVisages = [],
    lesCompagnons = [],
    //  ── LES GENS QU'ON ATTEND, TAPÉS À LA MAIN (0066) ─────────────
    //
    //  `rp_invite`. Le décor la sert et relève les écritures : c'est la
    //  troisième table que le joueur écrit lui-même depuis son carnet,
    //  après `rp` et `rp_colonne`.
    lesInvites = [],
    lesNomsDeColonnes = [],
    leRegistre = [],
    lesObjets = [],
    etatDeLaFiche = null,
    //  LES MODÈLES DÉJÀ EN BASE : ceux du forum (`joueur_id` nul) et
    //  ceux du joueur, comme la 0067 les range.
    lesModeles = [],
    //  LA PAGE DU SUJET MET CE TEMPS À VENIR, et `titreMuet` est le cas
    //  où elle ne vient pas du tout (sujet supprimé, forum en panne).
    sujetLent = 0,
    titreMuet = false,
    //  La page que rend un sujet, et les sujets que liste `/f78`.
    pageDuSujet = null,
    fichesListees = [],
    //  Les cartes déjà postées dans `/f45`, chacune `{compte, sujet,
    //  titre}`. `null` fait répondre 404 — section absente ou forum
    //  qui ne répond pas.
    cartesPostees = [],
    //  `true` fait refuser l'écriture de l'avatar par la base : c'est
    //  le cas où le champ doit le DIRE au lieu de laisser croire que
    //  c'est gardé.
    avatarRefuse = false,
    //  ── CE QUE LE JOURNAL D'ÉCRITURE RÉPOND (0092) ────────────────
    //
    //  `mon_ecriture()` : les mots et les RP du jour, de la semaine et
    //  du mois, plus les objectifs posés. Le décor garde les objectifs
    //  en mémoire pour qu'on puisse dire « après le champ rempli, la
    //  base a reçu ceci ».
    monEcriture = { mots: {}, rp: {}, objectifs: {} },
    //  LA RÉPONSE DE `mes_oeufs` (22 décembre) ; rien par défaut.
    oeufs = null,
    //  ── LA LIAISON EN TROIS ÉTAPES (30 décembre) ─────────────────
    //
    //  `carte_dresseur` dit s'il a un compte de jeu, donc s'il est
    //  validé. `undefined` : la base ne répond pas (404), et la page
    //  montre le formulaire dans le doute.
    compteDeJeu = undefined,
    //  LA VISITE GUIDÉE se lance à la première ouverture. Ailleurs dans
    //  le harnais, elle est déjà « vue » : son voile couvrirait les
    //  clics de tous les autres blocs.
    visite = false,
    //  ── LA FORME DE LA FICHE (0158) ───────────────────────────────
    //
    //  La ligne de `fiche_forme`, ou `null` : un joueur qui n'a jamais
    //  rien choisi. Le décor la garde en mémoire, et `fiche_apercu`
    //  rend une fiche qui DIT la forme reçue — enregistrée corrigée par
    //  l'essai — pour qu'on puisse mesurer ce que la page a demandé.
    laForme = null,
    lesMomentsLies = [],
    //  CE QUE `mon_avancement` RÉPOND (0179) ; `null` : la migration
    //  n'est pas posée.
    avancement = AVANCEMENT,
  } = {},
) {
  const q = await nav.newPage({ viewport: { width: 1440, height: 1000 } });
  const appels = [];
  let liaisonJouee = false;
  let brouillonsVus = brouillons.map((b) => ({ ...b }));
  /*  Les blocs de la fiche de liens (0110). Vides au départ : c'est
      l'état de tous ceux qui ont rempli leur fiche avant la migration,
      et c'est celui qu'il faut que l'écran sache ouvrir. */
  let blocsVus = blocs.map((b) => ({ ...b }));
  let formeVue = laForme === null ? null : { ...laForme };
  let momentsLiesVus = lesMomentsLies.map((m) => ({ ...m }));
  let modelesVus = lesModeles.map((m) => ({ ...m }));
  const ilYA = (min) => new Date(Date.now() - min * 60000).toISOString();
  const atelier = {
    mots: [
      {
        id: 1,
        auteur: "j-noor",
        pseudo: "Noor",
        genre: "mot",
        texte: "Qui sprinte ce soir ?",
        sprintId: null,
        mots: null,
        le: ilYA(50),
      },
      {
        id: 2,
        auteur: "j-noor",
        pseudo: "Noor",
        genre: "mot",
        texte: "Je lance dans 10 min.",
        sprintId: null,
        mots: null,
        le: ilYA(49),
      },
      {
        id: 3,
        auteur: "j-noor",
        pseudo: "Noor",
        genre: "sprint",
        texte: "Noor lance un sprint de 30 min, tout de suite.",
        sprintId: 9,
        mots: null,
        le: ilYA(40),
      },
      {
        id: 4,
        auteur: "j-erin",
        pseudo: "Erin",
        genre: "sprint",
        texte: "",
        sprintId: 9,
        mots: 312,
        le: ilYA(10),
      },
      {
        id: 5,
        auteur: "j-noor",
        pseudo: "Noor",
        genre: "sprint",
        texte: "",
        sprintId: 9,
        mots: 486,
        le: ilYA(9),
      },
    ],
    sprints: [{
      id: 12,
      lancePar: "j-noor",
      pseudo: "Noor",
      debut: new Date(Date.now() + 5 * 60000).toISOString(),
      fin: new Date(Date.now() + 20 * 60000).toISOString(),
      minutes: 15,
      sprinteurs: [{ joueurId: "j-noor", pseudo: "Noor", mots: null }],
    }],
  };
  let ecritureVue = {
    mots: { ...(monEcriture.mots ?? {}) },
    rp: { ...(monEcriture.rp ?? {}) },
    objectifs: { ...(monEcriture.objectifs ?? {}) },
  };
  const demandes = [];
  const jetonsVus = [];
  const usages = [];
  q.on("pageerror", (e) => soucis.push("erreur JS : " + e.message));
  if (Deno.env.get("WM_CONSOLE") === "1") {
    q.on("console", (m) => console.log("    console:", m.text().slice(0, 300)));
  }

  await q.route("**/*", (route) => {
    const u = new URL(route.request().url());
    const entetes = route.request().headers();
    //  AVEC QUI L'ON EST CONNECTÉE (0208). La page n'a pas `_userdata` :
    //  sans cet en-tête, Zed lisait la chronologie d'Ozias.
    if (
      u.pathname.startsWith("/rest/v1/") && /^Bearer /.test(entetes.authorization ?? "") &&
      entetes.authorization !== `Bearer ${entetes.apikey}` && !entetes["x-wm-membre"]
    ) soucis.push("demande sans le personnage connecté : " + u.pathname);

    //  L'ENVOI DU LIEN.
    //
    //  CE DÉCOR IGNORE LES CHAMPS QU'IL NE CONNAÎT PAS, comme GoTrue :
    //  le `POST /otp` ne lit que `email` et `create_user`, et un champ
    //  de plus dans le corps part à la poubelle sans un mot. C'est
    //  exactement ce qui a caché la faute du 3 novembre, alors le décor
    //  NOTE la destination qu'il a vraiment reçue — en paramètre d'URL,
    //  là où le client officiel la pose — et la mesure vérifie les deux
    //  côtés : le paramètre présent, et le corps sans `options`.
    if (u.pathname === "/auth/v1/otp") {
      appels.push({
        ou: "otp",
        corps: JSON.parse(route.request().postData() ?? "{}"),
        retour: u.searchParams.get("redirect_to"),
      });
      if (otp === "trop-vite") return route.fulfill({ status: 429, body: "{}" });
      if (otp === "non-autorisee") {
        //  LE SERVICE DE MAIL PAR DÉFAUT DE SUPABASE ne livre qu'aux
        //  adresses de l'équipe du projet. Ce refus-là n'est pas une
        //  panne : c'est un réglage qui manque, et il se dit autrement.
        return route.fulfill({
          status: 403,
          contentType: "application/json",
          body: JSON.stringify({ error_code: "email_address_not_authorized" }),
        });
      }
      if (otp === "refus") {
        return route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({ error_code: "validation_failed" }),
        });
      }
      return route.fulfill({ contentType: "application/json", body: "{}" });
    }

    //  LE RAFRAÎCHISSEMENT.
    if (u.pathname === "/auth/v1/token") {
      appels.push({ ou: "token", corps: JSON.parse(route.request().postData() ?? "{}") });
      if (rafraichissement === "refus") return route.fulfill({ status: 400, body: "{}" });
      return route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({
          access_token: JETON_NEUF,
          refresh_token: RAFRAICHIR,
          expires_in: 3600,
        }),
      });
    }

    //  ── POSTGREST CHOISIT LA FONCTION PAR LE NOM DE SES ARGUMENTS ────
    //
    //  C'est le défaut du 3 novembre au soir : mon code envoyait
    //  `{"p":{}}` à une fonction sans argument, et PostgREST répondait
    //  `404 PGRST202` — il cherchait une fonction qui aurait un `p`. Le
    //  décor acceptait n'importe quel corps, donc la mesure ne voyait
    //  rien, et la page accusait le staff d'une faute de mon côté.
    //
    //  Le décor refuse maintenant comme PostgREST refuse, DANS LES DEUX
    //  SENS : un `p` de trop sur la liaison, un `p` manquant sur le
    //  carnet. Les deux erreurs sont symétriques et toutes deux muettes
    //  si on ne les reproduit pas.
    const pasLaBonneSignature = (attenduP) => {
      const corps = JSON.parse(route.request().postData() ?? "{}");
      const aP = Object.hasOwn(corps, "p");
      if (aP === attenduP) return null;
      return route.fulfill({
        status: 404,
        contentType: "application/json",
        body: JSON.stringify({
          code: "PGRST202",
          details: `Searched for the function with parameter ${aP ? "p" : "none"}`,
        }),
      });
    };

    if (u.pathname.endsWith("/rest/v1/rpc/ma_validation")) {
      appels.push({ ou: "validation", corps: JSON.parse(route.request().postData() ?? "{}") });
      return validation === undefined
        ? route.fulfill({
          status: 404,
          contentType: "application/json",
          body: '{"code":"PGRST202"}',
        })
        : route.fulfill({ contentType: "application/json", body: JSON.stringify(validation) });
    }

    if (u.pathname.endsWith("/rest/v1/rpc/carte_dresseur") && compteDeJeu !== undefined) {
      return route.fulfill({
        contentType: "application/json",
        body: JSON.stringify(compteDeJeu ? { forumUserId: 42, pseudo: "Eliott Vanner" } : null),
      });
    }

    if (u.pathname.endsWith("/rest/v1/rpc/lier_mon_personnage")) {
      appels.push({
        ou: "lier",
        jeton: (entetes.authorization ?? "").replace("Bearer ", ""),
        corps: JSON.parse(route.request().postData() ?? "{}"),
      });
      const mauvais = pasLaBonneSignature(false);
      if (mauvais) return mauvais;
      if (refus === "RIEN_A_LIER") return route.fulfill({ status: 400, body: "{}" });
      liaisonJouee = true;
      return route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({ lies: autreAdresse === null ? 1 : 0, personnages: [] }),
      });
    }

    //  ── RANGER ───────────────────────────────────────────────────
    //
    //  Le décor REFUSE comme la base refuse : un Pokémon en pension ne
    //  bouge pas (0035). Sinon la mesure ne prouverait que ma politesse
    //  côté page — et c'est exactement le travers qui m'a coûté deux
    //  soirées cette semaine.
    if (u.pathname.endsWith("/rest/v1/rpc/ranger")) {
      const corps = JSON.parse(route.request().postData() ?? "{}");
      appels.push({ ou: "ranger", corps });
      const vise = (reponse.pokemon ?? []).find((k) => k.id === corps.p?.pokemonId);
      if (vise?.enPension) {
        return route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({ code: "P0001", message: "EN_PENSION" }),
        });
      }
      return route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({ range: true, echange: false }),
      });
    }

    /*  ── RENOMMER (0121, 14 décembre) ─────────────────────────────

        « Permet aussi l'édition du surnom. »

        LE DÉCOR REFAIT LE MÉNAGE DE LA BASE, il ne renvoie pas ce
        qu'on lui a donné. C'est tout l'enjeu de ce qui est mesuré en
        bas : l'écran doit réafficher CE QUE LA BASE A GARDÉ, et pas la
        saisie. Un décor qui renverrait la saisie telle quelle
        laisserait passer une page qui ignore la réponse — et le joueur
        garderait à l'écran un surnom que personne d'autre ne voit.

        LE MÉNAGE EST VOLONTAIREMENT RÉÉCRIT ICI, en JavaScript nu,
        plutôt qu'importé de `surnom.ts` : importer la fonction qu'on
        mesure ferait passer le contrôle même si les deux ménages
        divergeaient. C'est `surnom.test.ts` qui garde les deux
        d'accord avec le SQL. */
    if (u.pathname.endsWith("/rest/v1/rpc/renommer_un_pokemon")) {
      const corps = JSON.parse(route.request().postData() ?? "{}");
      appels.push({ ou: "renommer", corps });
      const brut = corps.p?.surnom;
      const propre = typeof brut !== "string"
        ? null
        : (brut.replace(/[\s 　﻿]+/g, " ").trim() || null);
      if (propre !== null && propre.length > 30) {
        return route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({ code: "P0001", message: "SURNOM_TROP_LONG" }),
        });
      }
      const vise = (reponse.pokemon ?? []).find((k) => k.id === corps.p?.pokemonId);
      if (vise !== undefined) vise.surnom = propre;
      return route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({ renomme: true, surnom: propre }),
      });
    }

    /*  ── LA GESTION DES CAPACITÉS (0122, 15 décembre) ─────────────

        LE DÉCOR REFUSE COMME LA BASE REFUSE, et c'est tout l'intérêt :
        la dernière capacité ne s'oublie pas (`DERNIERE_CAPACITE`), et
        une case de départ vide ne se déplace pas. Un décor qui dirait
        oui à tout ne prouverait que ma politesse côté page — « c'est
        exactement le travers qui m'a coûté deux soirées cette
        semaine », écrit plus haut pour `ranger`, et il vaut ici mot
        pour mot.

        LE DÉCOR ÉCRIT DANS `CARNET`, donc la relecture qui suit chaque
        geste montre le résultat. Sans ça, l'écran repeindrait
        l'ancien état et les contrôles d'après mesureraient le vide. */
    if (u.pathname.endsWith("/rest/v1/rpc/oublier_une_capacite")) {
      const corps = JSON.parse(route.request().postData() ?? "{}");
      appels.push({ ou: "oublier", corps });
      const pok = (reponse.pokemon ?? []).find((k) => k.id === corps.p?.pokemonId);
      const liste = pok?.capacites ?? [];
      const place = liste.find((c) => c.position === corps.p?.position);
      if (place === undefined) {
        return route.fulfill({
          contentType: "application/json",
          body: JSON.stringify({ oublie: false, raison: "CASE_DEJA_VIDE" }),
        });
      }
      if (liste.length <= 1) {
        return route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({ code: "P0001", message: "DERNIERE_CAPACITE" }),
        });
      }
      pok.capacites = liste.filter((c) => c.position !== corps.p.position);
      return route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({ oublie: true, nom: place.nom, position: place.position }),
      });
    }

    if (u.pathname.endsWith("/rest/v1/rpc/deplacer_une_capacite")) {
      const corps = JSON.parse(route.request().postData() ?? "{}");
      appels.push({ ou: "deplacer", corps });
      const { pokemonId, de, vers } = corps.p ?? {};
      const pok = (reponse.pokemon ?? []).find((k) => k.id === pokemonId);
      const liste = pok?.capacites ?? [];
      const source = liste.find((c) => c.position === de);
      if (source === undefined) {
        return route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({ code: "P0001", message: "CASE_DE_DEPART_VIDE" }),
        });
      }
      const cible = liste.find((c) => c.position === vers);
      source.position = vers;
      if (cible !== undefined) cible.position = de;
      return route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({ deplace: true, echange: cible !== undefined }),
      });
    }

    //  LE PLAN. Quatre états, pour que le tri et les teintes se
    //  mesurent : il ne sert à rien de rendre quatre lignes « à venir ».
    if (u.pathname.endsWith("/rest/v1/rpc/mes_oeufs")) {
      appels.push({ ou: "oeufs" });
      return route.fulfill({
        contentType: "application/json",
        body: JSON.stringify(
          oeufs ?? { oeufs: [], peutEclore: true, joursAvantLaProchaine: 0 },
        ),
      });
    }

    //  LES COMPTEURS D'USAGE (0166). À part dans `usages` : ils partent
    //  tout seuls, et « un seul appel à l'ouverture » ne parle pas d'eux.
    if (u.pathname.endsWith("/rpc/carnet_usage")) {
      usages.push({
        corps: JSON.parse(route.request().postData() ?? "{}"),
        auth: route.request().headers().authorization,
      });
      return route.fulfill({ contentType: "application/json", body: '{"gardees":1}' });
    }

    //  MON COIN (0160) : le vrai détail est éprouvé par accueil.mjs.
    //  OÙ EN EST LA PERSONNE (0179) : ses chiffres et ses médailles.
    if (u.pathname.endsWith("/rest/v1/rpc/mon_avancement")) {
      appels.push({ ou: "mon_avancement" });
      if (avancement === null) return route.fulfill({ status: 404, body: "{}" });
      return route.fulfill({
        contentType: "application/json",
        body: JSON.stringify(avancement),
      });
    }

    if (/\/rpc\/(mon_coin|coin_\w+)$/.test(u.pathname)) {
      const corps = JSON.parse(route.request().postData() ?? "{}");
      appels.push({ ou: u.pathname.split("/").pop(), corps });
      return route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({
          note: "Une note.",
          version: 1,
          favoris: [{ id: "f1", nom: corps.p?.nom ?? "Mon RP", adresse: "/t40-" }],
        }),
      });
    }

    if (u.pathname.endsWith("/rest/v1/rpc/capacites_a_venir")) {
      const corps = JSON.parse(route.request().postData() ?? "{}");
      appels.push({ ou: "aVenir", corps });
      return route.fulfill({
        contentType: "application/json",
        body: JSON.stringify([
          {
            capaciteId: 801,
            nom: "Plan Connue",
            niveau: 1,
            etat: "connue",
            type: "normal",
            puissance: 40,
            pp: 35,
            categorie: "physique",
          },
          {
            capaciteId: 802,
            nom: "Plan A Venir",
            niveau: 40,
            etat: "a_venir",
            type: "normal",
            puissance: 70,
            pp: 10,
            categorie: "speciale",
          },
          {
            capaciteId: 803,
            nom: "Plan Apprenable",
            niveau: 3,
            etat: "apprenable",
            type: "glace",
            puissance: 60,
            pp: 15,
            categorie: "speciale",
          },
          {
            capaciteId: 804,
            nom: "Plan En Attente",
            niveau: 20,
            etat: "en_attente",
            type: "feu",
            puissance: 90,
            pp: 10,
            categorie: "physique",
          },
        ]),
      });
    }

    //  ── LES CT ET L'APPRENTISSAGE (0090, 0091) ───────────────────
    //
    //  DEUX FONCTIONS, PAS UNE ÉCRITURE SUR LA TABLE : le navigateur
    //  n'a aucun droit sur `pokemon_capacite`. Le décor rend ce que la
    //  base rendrait, et le harnais vérifie que la page passe par là.
    //  ── LES ÉVOLUTIONS (0189) ────────────────────────────────────
    //  La base dit les chemins et ce qui manque ; le décor rend un
    //  Onix qui peut devenir Steelix par échange, et un chemin ouvert
    //  pour que le bouton paraisse.
    if (u.pathname.endsWith("/rest/v1/rpc/evolutions_du_pokemon")) {
      const corps = JSON.parse(route.request().postData() ?? "{}");
      appels.push({ ou: "evolutions_du_pokemon", corps });
      return route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({
          empeche: null,
          chemins: [
            {
              vers: 208,
              nom: "Steelix",
              par: "echange",
              objet: "Peau Métal",
              manque: "ECHANGE",
            },
            { vers: 10500, nom: "Onix d'essai", par: "niveau", niveau: 20, manque: null },
          ],
        }),
      });
    }
    //  ── LE POKÉDEX DES FORMES (0200) ──────────────────────────────
    //  Un Onix mâle eu, la femelle pas encore.
    if (u.pathname.endsWith("/rest/v1/rpc/mon_pokedex_des_formes")) {
      appels.push({
        ou: "mon_pokedex_des_formes",
        corps: JSON.parse(route.request().postData() ?? "{}"),
      });
      return route.fulfill({
        contentType: "application/json",
        body: JSON.stringify([
          { especeId: 95, forme: "", sexe: "m", obtenuLe: "2026-12-01T10:00:00Z" },
        ]),
      });
    }
    //  ── L'OBJET TENU (0198) ───────────────────────────────────────
    if (u.pathname.endsWith("/rest/v1/rpc/tenir_un_objet")) {
      const corps = JSON.parse(route.request().postData() ?? "{}");
      appels.push({ ou: "tenir_un_objet", corps });
      return route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({ fait: true, objetTenu: corps.p?.objetId }),
      });
    }
    if (u.pathname.endsWith("/rest/v1/rpc/faire_evoluer")) {
      const corps = JSON.parse(route.request().postData() ?? "{}");
      appels.push({ ou: "faire_evoluer", corps });
      return route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({ evolue: true, nom: "Onix d'essai", versEspece: 10500 }),
      });
    }
    //  CE QUE LA BASE DIRAIT PRÊT, pour le décor : le niveau seul, lu
    //  dans le même fichier — hors pension et hors obscurs (0189).
    if (u.pathname.endsWith("/rest/v1/rpc/mes_evolutions_pretes")) {
      const evo = JSON.parse(Deno.readTextFileSync("data/evolutions.json")).evolutions;
      const pretes = (reponse.pokemon ?? []).flatMap((k) => {
        if (k.enPension || k.obscur) return [];
        const formes = (evo[String(k.especeId)] ?? [])
          .filter((e) => e.par === "niveau" && k.niveau >= e.niveau)
          .map((e) => ({ vers: e.vers, nom: e.nom, par: e.par }));
        return formes.length === 0 ? [] : [{ pokemonId: k.id, formes }];
      });
      return route.fulfill({ contentType: "application/json", body: JSON.stringify(pretes) });
    }

    if (u.pathname.endsWith("/rest/v1/rpc/utiliser_une_ct")) {
      const corps = JSON.parse(route.request().postData() ?? "{}");
      appels.push({ ou: "utiliser_une_ct", corps });
      return route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({ apprise: false, raison: "A_CHOISIR", capacite: "Jackpot" }),
      });
    }

    if (u.pathname.endsWith("/rest/v1/rpc/apprendre_une_capacite")) {
      const corps = JSON.parse(route.request().postData() ?? "{}");
      appels.push({ ou: "apprendre_une_capacite", corps });
      return route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({ appris: true, position: corps.p?.position, oubliee: 33 }),
      });
    }

    //  ── L'AVATAR QU'ON CHANGE SOI-MÊME (0085) ────────────────────
    //
    //  PostgREST, pas une fonction : `grant update (avatar) on joueur`
    //  et une politique sur `mes_joueurs()`. On garde l'adresse ET LE
    //  FILTRE, parce que le filtre est ce qui empêche de donner la
    //  même image à tous ses personnages d'un seul clic.
    if (u.pathname.endsWith("/rest/v1/joueur")) {
      const corps = JSON.parse(route.request().postData() ?? "{}");
      appels.push({
        ou: "garder-avatar",
        methode: route.request().method(),
        corps,
        //  LA RECHERCHE EN ENTIER SERAIT UNE CHAÎNE DE REQUÊTE : on ne
        //  garde que la présence du filtre, c'est tout ce qu'on teste.
        filtre: u.search.includes("id=eq."),
      });
      if (avatarRefuse) {
        return route.fulfill({
          status: 403,
          contentType: "application/json",
          body: JSON.stringify({ code: "42501", message: "permission denied" }),
        });
      }
      return route.fulfill({ status: 204, body: "" });
    }

    //  ── LES COMPAGNONS ───────────────────────────────────────────
    //
    //  La table existait depuis la 0036 et n'était lisible par
    //  personne : RLS active, aucune politique de lecture. Le décor la
    //  sert maintenant, parce que la 0058 l'ouvre.
    if (u.pathname.endsWith("/rest/v1/rp_participant")) {
      appels.push({ ou: "lire-compagnons" });
      return route.fulfill({
        contentType: "application/json",
        body: JSON.stringify(lesCompagnons),
      });
    }

    if (u.pathname.endsWith("/rest/v1/rp_invite")) {
      const methode = route.request().method();
      if (methode === "GET") {
        appels.push({ ou: "lire-invites" });
        return route.fulfill({
          contentType: "application/json",
          body: JSON.stringify(lesInvites),
        });
      }
      appels.push({
        ou: `${methode}-invite`,
        corps: methode === "POST" ? JSON.parse(route.request().postData() ?? "{}") : null,
        ou_quoi: u.search,
      });
      return route.fulfill({ status: 204, body: "" });
    }

    //  ── LE REGISTRE, ET LES NOMS D'OBJETS ────────────────────────
    //
    //  Le récap de butin lit le registre du sujet et ne garde que les
    //  lignes à son nom. Le décor en sert donc de DEUX joueurs : si le
    //  filtre tombait, le récap afficherait le butin de la table, et
    //  c'est exactement la faute qu'on veut voir.
    if (u.pathname.endsWith("/rest/v1/registre")) {
      appels.push({ ou: "lire-registre", ou_quoi: u.search });
      return route.fulfill({
        contentType: "application/json",
        body: JSON.stringify(leRegistre),
      });
    }

    if (u.pathname.endsWith("/rest/v1/objet")) {
      appels.push({ ou: "lire-objets", ou_quoi: u.search });
      return route.fulfill({
        contentType: "application/json",
        body: JSON.stringify(lesObjets),
      });
    }

    //  ── LES NOMS DE COLONNES ─────────────────────────────────────
    //
    //  `rp_colonne` de la 0059. L'upsert passe par un POST avec
    //  `Prefer: resolution=merge-duplicates`, et le retour au mot par
    //  défaut par un DELETE : le décor relève les deux tels quels.
    if (u.pathname.endsWith("/rest/v1/rp_colonne")) {
      const methode = route.request().method();
      if (methode === "GET") {
        appels.push({ ou: "lire-noms" });
        return route.fulfill({
          contentType: "application/json",
          body: JSON.stringify(lesNomsDeColonnes),
        });
      }
      appels.push({
        ou: `${methode}-nom`,
        corps: JSON.parse(route.request().postData() ?? "{}"),
        ou_quoi: u.search,
        prefere: route.request().headers()["prefer"] ?? "",
      });
      return route.fulfill({ status: 204, body: "" });
    }

    //  ── LE TABLEAU DES RP ────────────────────────────────────────
    //
    //  Le décor REFUSE comme la base refuse : on n'ajoute qu'une carte
    //  « prévue » (0037). Sinon la mesure ne prouverait que ma
    //  politesse côté page.
    if (u.pathname.endsWith("/rest/v1/rp")) {
      const methode = route.request().method();
      if (methode === "GET") {
        appels.push({ ou: "lire-rp" });
        //  LE DÉCOR REFUSE UNE COLONNE QUI N'EXISTE PAS, COMME POSTGREST :
        //  le 27 décembre, Écrire triait sur `dernier_message_le` — la base
        //  répondait 400, la liste restait vide, et le décor laissait
        //  passer. Les colonnes sont celles des migrations de `rp`.
        const COLONNES_RP = new Set([
          "dernier_auteur",
          "dernier_le",
          "dernier_message",
          "description",
          "etat",
          "extrait",
          "forum_id",
          "forum_nom",
          "joueur_id",
          "lieu_choisi",
          "ordre",
          "prevu",
          "releve_le",
          "reponses",
          "sujet_id",
          "titre",
        ]);
        const demandees = [
          ...(u.searchParams.get("select") ?? "").split(",").map((c) =>
            c.split("(")[0].split(":")[0]
          ),
          ...(u.searchParams.get("order") ?? "").split(",").map((c) => c.split(".")[0]),
        ].map((c) => c.trim()).filter((c) => c !== "" && c !== "*" && !c.includes("!"));
        const inconnue = demandees.find((c) =>
          /^[a-z_]+$/.test(c) && !COLONNES_RP.has(c) && !c.startsWith("rp_")
        );
        if (inconnue !== undefined) {
          return route.fulfill({
            status: 400,
            contentType: "application/json",
            body: JSON.stringify({
              code: "42703",
              message: `column rp.${inconnue} does not exist`,
            }),
          });
        }
        return route.fulfill({
          contentType: "application/json",
          body: JSON.stringify(lesRp),
        });
      }
      const corps = JSON.parse(route.request().postData() ?? "{}");
      appels.push({ ou: `${methode}-rp`, corps, ou_quoi: u.search });
      if (methode === "POST" && corps.etat !== "prevu") {
        return route.fulfill({
          status: 403,
          contentType: "application/json",
          body: JSON.stringify({ code: "42501" }),
        });
      }
      return route.fulfill({ status: 204, body: "" });
    }

    //  ── 0173 · LES RP DONT LE SUJET N'EXISTE PAS ENCORE ──────────
    if (u.pathname.endsWith("/rest/v1/rp_projet")) {
      const methode = route.request().method();
      if (methode === "GET") {
        appels.push({ ou: "lire-rp_projet" });
        return route.fulfill({
          contentType: "application/json",
          body: JSON.stringify(lesProjets),
        });
      }
      const corps = JSON.parse(route.request().postData() ?? "{}");
      appels.push({ ou: `${methode}-rp_projet`, corps, ou_quoi: u.search });
      if (methode === "POST") {
        return route.fulfill({
          status: 201,
          contentType: "application/json",
          body: JSON.stringify([{ id: "projet-neuf", ...corps }]),
        });
      }
      return route.fulfill({ status: 204, body: "" });
    }
    if (u.pathname.endsWith("/rest/v1/rpc/visages")) {
      appels.push({ ou: "visages", corps: JSON.parse(route.request().postData() ?? "{}") });
      return route.fulfill({
        contentType: "application/json",
        body: JSON.stringify(lesVisages),
      });
    }

    //  ── LES LIENS ET L'ÉTAT DE LA FICHE ──────────────────────────
    if (u.pathname.endsWith("/rest/v1/lien")) {
      const methode = route.request().method();
      if (methode === "GET") {
        appels.push({ ou: "lire-lien" });
        return route.fulfill({
          contentType: "application/json",
          body: JSON.stringify(lesLiens),
        });
      }
      appels.push({
        ou: `${methode}-lien`,
        corps: JSON.parse(route.request().postData() ?? "{}"),
        ou_quoi: u.search,
      });
      return route.fulfill({ status: 204, body: "" });
    }

    //  ── LA FORME, ET L'APERÇU QUI LA DIT (0158) ──────────────────
    if (u.pathname.endsWith("/rest/v1/fiche_forme")) {
      const methode = route.request().method();
      if (methode === "GET") {
        appels.push({ ou: "lire-fiche_forme" });
        return route.fulfill({
          contentType: "application/json",
          body: JSON.stringify(formeVue === null ? [] : [formeVue]),
        });
      }
      const corps = JSON.parse(route.request().postData() ?? "{}");
      appels.push({ ou: `${methode}-fiche_forme`, corps, ou_quoi: u.search });
      formeVue = { ...(formeVue ?? {}), ...corps };
      return route.fulfill({ status: 201, body: "" });
    }
    if (u.pathname.endsWith("/rest/v1/rpc/fiche_apercu")) {
      const corps = JSON.parse(route.request().postData() ?? "{}");
      const essai = corps.p?.essai ?? {};
      appels.push({ ou: "fiche-apercu", essai });
      const f = {
        mise_en_page: "identite-onglets",
        teinte: "lac",
        ...(formeVue ?? {}),
        ...essai,
      };
      //  UNE FICHE QUI DIT SA FORME, et deux parties : de quoi voir les
      //  onglets s'allumer dans l'aperçu.
      return route.fulfill({
        contentType: "application/json",
        body: JSON.stringify(
          `<div class="wm-fdl wm-fdl--${f.mise_en_page} wm-fdl--${f.teinte}" data-wm-onglet="liens">` +
            `<div class="wm-fdl__bandeau wm-fdl__bandeau--avatar"><div class="wm-fdl__qui">` +
            `<div class="wm-fdl__nom">Jake</div></div></div>` +
            `<div class="wm-fdl__onglets"><span class="wm-fdl__onglet" data-wm-vers="liens">` +
            `<span>Liens</span></span><span class="wm-fdl__onglet" data-wm-vers="rp">` +
            `<span>RP</span></span></div><div class="wm-fdl__corps">` +
            `<div class="wm-fdl__panneau" data-wm-panneau="liens">les liens</div>` +
            `<div class="wm-fdl__panneau" data-wm-panneau="rp">les rp</div></div></div>`,
        ),
      });
    }
    if (u.pathname.endsWith("/rest/v1/fiche_moment_rp")) {
      const methode = route.request().method();
      if (methode === "GET") {
        appels.push({ ou: "lire-fiche_moment_rp" });
        return route.fulfill({
          contentType: "application/json",
          body: JSON.stringify(momentsLiesVus),
        });
      }
      const corps = JSON.parse(route.request().postData() ?? "{}");
      appels.push({ ou: `${methode}-fiche_moment_rp`, corps, ou_quoi: u.search });
      if (methode === "POST") momentsLiesVus.push(corps);
      if (methode === "DELETE") {
        const m = /moment_id=eq\.([^&]+)&sujet_id=eq\.(\d+)/.exec(u.search);
        momentsLiesVus = momentsLiesVus.filter((x) =>
          !(m !== null && x.moment_id === m[1] && x.sujet_id === Number(m[2]))
        );
      }
      return route.fulfill({ status: 204, body: "" });
    }

    if (u.pathname.endsWith("/rest/v1/rpc/fiche_a_publier")) {
      appels.push({ ou: "fiche-a-publier" });
      return route.fulfill({
        contentType: "application/json",
        body: JSON.stringify(etatDeLaFiche),
      });
    }

    if (u.pathname.endsWith("/rest/v1/rpc/fiche_est_publiee")) {
      appels.push({
        ou: "fiche-est-publiee",
        corps: JSON.parse(route.request().postData() ?? "{}"),
      });
      return route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({ ok: true }),
      });
    }

    //  ── LES QUATRE TABLES DE LA FICHE ────────────────────────────
    //
    //  PostgREST, pas une fonction : c'est la RLS qui filtre. Le décor
    //  garde les lignes pour que les interrupteurs se mesurent sur ce
    //  qui est VRAIMENT parti — « affiché » décide si un texte intime
    //  sort du carnet, et une bascule qui ne part pas est pire qu'une
    //  bascule absente.
    for (const t of ["fiche_champ", "fiche_description", "fiche_trait", "fiche_moment"]) {
      if (!u.pathname.endsWith(`/rest/v1/${t}`)) continue;
      const methode = route.request().method();
      if (methode === "GET") {
        appels.push({ ou: `lire-${t}` });
        return route.fulfill({
          contentType: "application/json",
          body: JSON.stringify(fiche[t] ?? []),
        });
      }
      const corps = JSON.parse(route.request().postData() ?? "{}");
      appels.push({ ou: `${methode}-${t}`, corps, ou_quoi: u.search });
      //  LA BASE REFUSE UN MOMENT `auto` INSÉRÉ PAR UN JOUEUR (0033) :
      //  le décor refuse pareil, sinon la mesure ne prouverait que ma
      //  politesse.
      if (t === "fiche_moment" && methode === "POST" && corps.auto === true) {
        return route.fulfill({
          status: 403,
          contentType: "application/json",
          body: JSON.stringify({
            code: "42501",
            message: "new row violates row-level security policy",
          }),
        });
      }
      return route.fulfill({ status: 204, body: "" });
    }

    //  ── LE JOURNAL (0168) ─────────────────────────────────────────
    if (u.pathname.endsWith("/rest/v1/fiche_journal")) {
      const methode = route.request().method();
      if (methode === "GET") {
        appels.push({ ou: "lire-fiche_journal" });
        return route.fulfill({
          contentType: "application/json",
          body: JSON.stringify(lesPages),
        });
      }
      const corps = JSON.parse(route.request().postData() ?? "{}");
      appels.push({ ou: `${methode}-fiche_journal`, corps, ou_quoi: u.search });
      if (methode === "POST") {
        return route.fulfill({
          status: 201,
          contentType: "application/json",
          body: JSON.stringify([{
            id: "page-neuve",
            ecrit_le: "2026-12-26T10:00:00Z",
            jour: "",
            titre: "",
            texte: "",
            image: "",
            affiche: true,
          }]),
        });
      }
      return route.fulfill({ status: 204, body: "" });
    }
    //  ── L'AVATAR DE CHAQUE LIEN (0177) ─────────────────────────────
    if (u.pathname.endsWith("/rest/v1/rpc/avatars_de_mes_liens")) {
      appels.push({ ou: "avatars_de_mes_liens" });
      return route.fulfill({
        contentType: "application/json",
        body: JSON.stringify(lesLiens.map((l) => ({
          forum_user_id: l.cible_forum_id,
          avatar: lesMembres.find((m) => m.forum_user_id === l.cible_forum_id)?.avatar ?? "",
        }))),
      });
    }
    //  ── L'ARBRE GÉNÉALOGIQUE (0209) ───────────────────────────────
    if (u.pathname.endsWith("/rest/v1/rpc/mon_arbre")) {
      return route.fulfill({ contentType: "application/json", body: JSON.stringify(monArbre) });
    }
    if (u.pathname.endsWith("/rest/v1/rpc/arbre_propositions")) {
      return route.fulfill({
        contentType: "application/json",
        body: JSON.stringify(propositionsDArbre),
      });
    }
    if (u.pathname.endsWith("/rest/v1/rpc/ecrire_mon_arbre")) {
      const p = JSON.parse(route.request().postData() ?? "{}").p ?? {};
      appels.push({ ou: "ecrire_mon_arbre", corps: p });
      return route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({ montre: p.montre, personnes: p.personnes }),
      });
    }
    //  ── CHERCHER QUELQU'UN (0168) ─────────────────────────────────
    if (u.pathname.endsWith("/rest/v1/rpc/membres_a_lier")) {
      const p = JSON.parse(route.request().postData() ?? "{}").p ?? {};
      appels.push({ ou: "membres_a_lier", corps: p });
      const texte = String(p.texte ?? "").toLowerCase();
      return route.fulfill({
        contentType: "application/json",
        body: JSON.stringify(
          texte.length < 2
            ? []
            : lesMembres.filter((m) => m.pseudo.toLowerCase().includes(texte)),
        ),
      });
    }
    //  ── RELIRE SA PRÉSENTATION (0168) ─────────────────────────────
    if (u.pathname.endsWith("/rest/v1/rpc/ma_presentation")) {
      appels.push({ ou: "ma_presentation" });
      return route.fulfill({
        contentType: "application/json",
        body: JSON.stringify(
          maPresentation === null ? {} : { sujet_id: maPresentation.sujet, faceclaim: "" },
        ),
      });
    }
    if (maPresentation !== null && u.pathname === `/t${maPresentation.sujet}-`) {
      appels.push({ ou: "lire-la-presentation" });
      return route.fulfill({ contentType: "text/html", body: maPresentation.html });
    }

    //  ── LES BLOCS DE LA FICHE DE LIENS (0110) ────────────────────
    //
    //  « on peut réorganiser les blocs dans l'ordre que l'on
    //  souhaite ». Le décor garde la liste en mémoire : on veut
    //  pouvoir dire « après le clic, la base a reçu l'ordre 0 pour
    //  celui-ci et 1 pour celui-là », et pas seulement « deux
    //  requêtes sont parties ».
    if (u.pathname.endsWith("/rest/v1/rpc/fiche_blocs_par_defaut")) {
      appels.push({ ou: "blocs-par-defaut" });
      if (blocsVus.length === 0) {
        blocsVus = [
          {
            id: "b-identite",
            genre: "identite",
            titre: "",
            texte: "",
            ordre: 0,
            affiche: true,
            reglages: {},
          },
          {
            id: "b-histoire",
            genre: "histoire",
            titre: "",
            texte: "",
            ordre: 1,
            affiche: true,
            reglages: {},
          },
          {
            id: "b-chrono",
            genre: "chronologie",
            titre: "",
            texte: "",
            ordre: 2,
            affiche: true,
            reglages: {},
          },
          {
            id: "b-liens",
            genre: "liens",
            titre: "",
            texte: "",
            ordre: 3,
            affiche: true,
            reglages: { colonnes: 2 },
          },
          {
            id: "b-rp",
            genre: "rp",
            titre: "",
            texte: "",
            ordre: 4,
            affiche: true,
            reglages: { etats: ["prevu", "en-cours"] },
          },
        ];
      }
      return route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({ poses: blocsVus.length }),
      });
    }

    if (u.pathname.endsWith("/rest/v1/fiche_bloc")) {
      const methode = route.request().method();
      if (methode === "GET") {
        appels.push({ ou: "lire-fiche_bloc" });
        return route.fulfill({
          contentType: "application/json",
          body: JSON.stringify([...blocsVus].sort((a, b) => a.ordre - b.ordre)),
        });
      }
      const corps = JSON.parse(route.request().postData() ?? "{}");
      //  `?id=eq.b-liens` — on lit l'identifiant visé comme PostgREST
      //  le reçoit, pour que le décor se trompe de la même façon que
      //  la base si la page vise mal.
      const vise = /id=eq\.([^&]+)/.exec(u.search)?.[1] ?? "";
      appels.push({ ou: `${methode}-fiche_bloc`, corps, vise });
      if (methode === "PATCH") {
        blocsVus = blocsVus.map((b) => (b.id === vise ? { ...b, ...corps } : b));
        return route.fulfill({ status: 204, body: "" });
      }
      if (methode === "DELETE") {
        blocsVus = blocsVus.filter((b) => b.id !== vise);
        return route.fulfill({ status: 204, body: "" });
      }
      const neuf = {
        id: `b-${corps.genre}-${blocsVus.length}`,
        genre: corps.genre,
        titre: "",
        texte: "",
        ordre: corps.ordre ?? 0,
        affiche: true,
        reglages: {},
      };
      blocsVus = [...blocsVus, neuf];
      return route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify([neuf]),
      });
    }

    //  ── LA TABLE DES BROUILLONS, PAR POSTGREST ───────────────────
    //
    //  Ce n'est plus une fonction : c'est la table, et c'est la RLS qui
    //  filtre. Le décor garde les lignes en mémoire pour que
    //  l'enregistrement différé se mesure vraiment — qu'on puisse dire
    //  « après deux secondes, la base a reçu ceci », et pas seulement
    //  « une requête est partie ».
    if (u.pathname.endsWith("/rest/v1/brouillon")) {
      const jeton = (entetes.authorization ?? "").replace("Bearer ", "");
      jetonsVus.push(jeton);
      if (route.request().method() === "DELETE") {
        const place = u.searchParams.get("place") ?? "";
        appels.push({ ou: "effacer-brouillon", place });
        brouillonsVus = brouillonsVus.filter((b) => `eq.${b.place}` !== place);
        return route.fulfill({ status: 204, body: "" });
      }
      if (route.request().method() === "POST") {
        const corps = JSON.parse(route.request().postData() ?? "{}");
        appels.push({ ou: "ecrire", jeton, corps });
        if (ecriture === "refus") return route.fulfill({ status: 500, body: "{}" });
        brouillonsVus = [
          ...brouillonsVus.filter((b) => b.place !== corps.place),
          corps,
        ].sort((a, b) => a.place - b.place);
        return route.fulfill({ status: 201, body: "" });
      }
      appels.push({ ou: "brouillons", jeton });
      if (ecriture === "muet") return route.fulfill({ status: 500, body: "{}" });
      return route.fulfill({
        contentType: "application/json",
        body: JSON.stringify(brouillonsVus),
      });
    }

    //  ── LES MODÈLES DE RP, ET LA RÉSOLUTION QU'ON EXIGE ──────────────
    //
    //  Le décor garde les lignes ET IL EXIGE `on_conflict` : sans ce
    //  paramètre, PostgREST résout sur la clé primaire et l'upsert se
    //  comporte comme un insert. C'est le défaut du 23 novembre — « je
    //  n'arrive pas à sauvegarder les modèles » — et un décor qui
    //  l'accepterait quand même le laisserait revenir.
    if (u.pathname.endsWith("/rest/v1/rp_modele")) {
      const methode = route.request().method();
      if (methode === "POST") {
        const corps = JSON.parse(route.request().postData() ?? "{}");
        const sur = u.searchParams.get("on_conflict");
        appels.push({ ou: "modele-garde", corps, sur });
        //  CE QUE LA VRAIE BASE RÉPOND quand la résolution n'est pas
        //  nommée : la seconde sauvegarde lève sur l'unicité.
        if (sur !== "joueur_id,nom") {
          return route.fulfill({
            status: 409,
            contentType: "application/json",
            body: JSON.stringify({
              message: 'duplicate key value violates unique constraint "rp_modele_un_nom"',
            }),
          });
        }
        modelesVus = [
          ...modelesVus.filter((m) => m.joueur_id === null || m.nom !== corps.nom),
          { id: `mod-${corps.nom}`, ...corps },
        ];
        return route.fulfill({
          status: 201,
          contentType: "application/json",
          body: JSON.stringify([{ id: `mod-${corps.nom}`, ...corps }]),
        });
      }
      if (methode === "DELETE") {
        const id = (u.searchParams.get("id") ?? "").replace("eq.", "");
        appels.push({ ou: "modele-ote", id });
        modelesVus = modelesVus.filter((m) => m.id !== id);
        return route.fulfill({ status: 204, body: "" });
      }
      appels.push({ ou: "modeles" });
      return route.fulfill({
        contentType: "application/json",
        body: JSON.stringify(modelesVus),
      });
    }

    //  ── LES OBJECTIFS ET LE JOURNAL (0092) ───────────────────────────

    if (u.pathname.endsWith("/rest/v1/rpc/mon_ecriture")) {
      appels.push({ ou: "mon-ecriture" });
      return route.fulfill({
        contentType: "application/json",
        body: JSON.stringify(ecritureVue),
      });
    }

    //  ── LES STATS ET LES SPRINTS (0187) ─────────────────────────────
    if (u.pathname.endsWith("/rest/v1/rpc/mes_stats_d_ecriture")) {
      appels.push({ ou: "stats" });
      const jours = Array.from({ length: 30 }, (_, i) => {
        const d = new Date(Date.UTC(2026, 11, 27 - 29 + i));
        return {
          jour: d.toISOString().slice(0, 10),
          mots: i % 3 === 0 ? 0 : 100 + ((i * 37) % 400),
          envois: i % 3 === 0 ? 0 : 1,
        };
      });
      return route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({
          aujourdhui: "2026-12-27",
          jours,
          mois: Array.from({ length: 12 }, (_, i) => ({
            mois: `${i < 1 ? 2025 : 2026}-${String(((i + 11) % 12) + 1).padStart(2, "0")}`,
            mots: 1000 + i * 300,
          })),
          serie: 2,
          semaine: ["2026-12-21", "2026-12-23", "2026-12-24", "2026-12-26", "2026-12-27"],
          total: { mots: 41280, envois: 67, sprints: 23, meilleur: { mots: 840, minutes: 30 } },
        }),
      });
    }
    //  ── LE CHAT ET LES SPRINTS COMMUNS (0192) ───────────────────────
    //
    //  Un petit état : les messages du salon, un sprint de Noor à
    //  rejoindre. Le sprint rejoint finit TROIS SECONDES plus tard, pour
    //  voir la fin sans attendre un quart d'heure.
    if (
      u.pathname.includes("/rest/v1/rpc/") &&
      /l_atelier|dire_a_l_atelier|lancer_un_sprint|rejoindre_le_sprint|finir_mon_sprint/.test(
        u.pathname,
      )
    ) {
      const nom = u.pathname.split("/").pop();
      const p = JSON.parse(route.request().postData() ?? "{}").p ?? {};
      appels.push({ ou: `chat:${nom}`, corps: p });
      const json = (v) =>
        route.fulfill({ contentType: "application/json", body: JSON.stringify(v) });
      if (nom === "dire_a_l_atelier") {
        atelier.mots.push({
          id: atelier.mots.length + 100,
          auteur: p.joueurId,
          pseudo: "Jake Dalziel",
          genre: "mot",
          texte: p.texte,
          sprintId: null,
          mots: null,
          le: new Date().toISOString(),
        });
        return json({ id: atelier.mots.length + 99 });
      }
      if (nom === "lancer_un_sprint") {
        const debut = Date.now() + (p.dans ?? 0) * 60000;
        return json({
          id: 50,
          debut: new Date(debut).toISOString(),
          fin: new Date(debut + p.minutes * 60000).toISOString(),
        });
      }
      if (nom === "rejoindre_le_sprint") {
        const s = atelier.sprints.find((x) => x.id === p.sprintId);
        s.debut = new Date(Date.now()).toISOString();
        s.fin = new Date(Date.now() + 3000).toISOString();
        s.sprinteurs.push({ joueurId: p.joueurId, pseudo: "Jake Dalziel", mots: null });
        return json({ id: s.id, debut: s.debut, fin: s.fin });
      }
      if (nom === "finir_mon_sprint") {
        atelier.mots.push({
          id: atelier.mots.length + 100,
          auteur: p.joueurId,
          pseudo: "Jake Dalziel",
          genre: "sprint",
          texte: "",
          sprintId: p.sprintId,
          mots: p.mots,
          le: new Date().toISOString(),
        });
        return json({ mots: p.mots });
      }
      return json({
        salon: p.salon ?? "general",
        mots: (p.salon ?? "general") === "general" ? atelier.mots : [],
        sprints: atelier.sprints,
        salons: [{ salon: "a:x:y", avec: "j-noor", pseudo: "Noor" }],
        trouves: (p.cherche ?? "").length >= 2
          ? [{ joueurId: "j-erin", pseudo: "Erin", salon: "a:y:z" }]
          : [],
      });
    }
    if (u.pathname.endsWith("/rest/v1/sprint_fait")) {
      appels.push({ ou: "sprint-fait", corps: JSON.parse(route.request().postData() ?? "{}") });
      return route.fulfill({ status: 201, body: "" });
    }

    if (u.pathname.endsWith("/rest/v1/objectif_de_mots")) {
      const methode = route.request().method();
      if (methode === "POST") {
        const corps = JSON.parse(route.request().postData() ?? "{}");
        appels.push({ ou: "objectif-pose", corps });
        ecritureVue = {
          ...ecritureVue,
          objectifs: { ...ecritureVue.objectifs, [corps.portee]: corps.mots },
        };
        return route.fulfill({ status: 201, body: "" });
      }
      if (methode === "DELETE") {
        const portee = (u.searchParams.get("portee") ?? "").replace("eq.", "");
        appels.push({ ou: "objectif-ote", portee });
        const reste = { ...ecritureVue.objectifs };
        delete reste[portee];
        ecritureVue = { ...ecritureVue, objectifs: reste };
        return route.fulfill({ status: 204, body: "" });
      }
      return route.fulfill({ contentType: "application/json", body: "[]" });
    }

    if (u.pathname.endsWith("/rest/v1/ecriture")) {
      const corps = JSON.parse(route.request().postData() ?? "{}");
      appels.push({ ou: "ecriture-notee", corps });
      //  LE DÉCOR FAIT CE QUE FERAIT LA VRAIE BASE : la ligne entre, et
      //  le total du jour la contient à la relecture suivante.
      const jour = (ecritureVue.mots.jour ?? 0) + (corps.mots ?? 0);
      ecritureVue = {
        ...ecritureVue,
        mots: { ...ecritureVue.mots, jour },
      };
      return route.fulfill({ status: 201, body: "" });
    }

    if (u.pathname.endsWith("/rest/v1/rpc/carnet_de_la_session")) {
      const jeton = (entetes.authorization ?? "").replace("Bearer ", "");
      jetonsVus.push(jeton);
      appels.push({
        ou: "carnet",
        jeton,
        corps: JSON.parse(route.request().postData() ?? "{}"),
      });
      const mauvais = pasLaBonneSignature(true);
      if (mauvais) return mauvais;
      if (refus === "panne") return route.fulfill({ status: 500, body: "{}" });
      //  LE STAFF A POSÉ L'ADRESSE APRÈS LA LIAISON. Tant que la liaison
      //  n'a pas été rejouée dans cette visite, la base ne connaît
      //  personne derrière cette connexion.
      if (autreAdresse !== null || (valideeApres && !liaisonJouee)) {
        return route.fulfill({ contentType: "application/json", body: "null" });
      }
      return route.fulfill({
        contentType: "application/json",
        body: JSON.stringify(reponse),
      });
    }

    if (u.href.startsWith(BASE)) {
      const dans = u.href.slice(BASE.length);
      //  LE PAQUET D'À CÔTÉ. `"vieux"` est le 3 novembre : un script
      //  d'avant le contrat, qui n'annonce aucun numéro. `"absent"` est
      //  la panne de réseau, et `"autre"` la page restée en arrière.
      if (dans === "js/carnet.js" && script !== "neuf") {
        if (script === "absent") return route.fulfill({ status: 404, body: "" });
        return route.fulfill({
          contentType: "text/javascript; charset=utf-8",
          body: script === "autre" ? "window.wmCarnetVersion = 99;" : "/* d'avant */",
        });
      }
      try {
        const octets = readFileSync(R + dans);
        const type = dans.endsWith(".css")
          ? "text/css; charset=utf-8"
          : dans.endsWith(".js")
          ? "text/javascript; charset=utf-8"
          : dans.endsWith(".json")
          ? "application/json"
          : "application/octet-stream";
        return route.fulfill({ contentType: type, body: octets });
      } catch {
        return route.fulfill({
          contentType: "image/svg+xml",
          body: '<svg xmlns="http://www.w3.org/2000/svg" width="4" height="4"></svg>',
        });
      }
    }

    if (u.hostname.endsWith("googleapis.com") || u.hostname.endsWith("gstatic.com")) {
      return route.fulfill({ contentType: "text/css", body: "" });
    }

    if (u.pathname === "/profile") {
      demandes.push(u.pathname + u.search);
      if (forumMuet) return route.fulfill({ status: 503, body: "" });
      return route.fulfill({
        contentType: "text/html; charset=utf-8",
        body: pageDeProfil({ compte }),
      });
    }

    if (u.href.split("#")[0] === ADRESSE) {
      return route.fulfill({
        contentType: "text/html; charset=utf-8",
        body: readFileSync(R + "pages/carnet.html", "utf8"),
      });
    }

    //  ── LA SECTION DES CARTES DRESSEUR ───────────────────────────────
    //
    //  « Quand la Trainer card est postée : changer le bouton pour
    //  "Accéder à ma Trainer Card" » — 1er décembre. Le carnet va lire
    //  `/f45` et apparie par le compte de l'auteur.
    //
    //  DEUX LIENS `/uN` PAR LIGNE, COMME SUR LE VRAI FORUM : l'auteur
    //  dans `.topic-author`, le dernier qui a répondu dans `.lastpost`.
    //  C'est ce décor-là qui rend le contrôle utile : un harnais qui ne
    //  servirait qu'un seul lien par ligne laisserait passer la faute
    //  que `sujetsParCompte` est écrite pour éviter.
    if (u.pathname.startsWith("/f45")) {
      demandes.push(u.pathname);
      if (cartesPostees === null) return route.fulfill({ status: 404, body: "" });
      return route.fulfill({
        contentType: "text/html; charset=utf-8",
        body: `<html><body><ul>${
          cartesPostees.map((c) =>
            `<li class="row"><a class="topictitle" href="${c.sujet}">${c.titre}</a>` +
            `<span class="topic-author"><a href="/u${c.compte}">lui</a></span>` +
            `<span class="lastpost"><a href="/u3">Maître du Jeu</a></span></li>`
          ).join("")
        }</ul></body></html>`,
      });
    }

    //  ── LA LISTE DES FICHES DE LIENS ─────────────────────────────────
    //  Ce qui départage une fiche supprimée d'un 404 passager.
    if (u.pathname.startsWith("/f78")) {
      demandes.push(u.pathname);
      return route.fulfill({
        contentType: "text/html; charset=utf-8",
        body: `<html><body><ul>${
          fichesListees.map((n) =>
            `<li><a class="topictitle" href="/t${n}-fiche">Fiche</a></li>`
          )
            .join("")
        }</ul></body></html>`,
      });
    }

    //  ── LA PAGE D'UN SUJET, POUR EN LIRE LE TITRE ────────────────────
    //
    //  `/t1450-` : c'est ce que la page va chercher quand on ajoute une
    //  carte sans taper de titre. ET ELLE PEUT ÊTRE LENTE — une page de
    //  Forumactif entière, une à trois secondes. `sujetLent` sert à
    //  mesurer ce que l'écran dit PENDANT ce temps-là, qui est tout le
    //  défaut du 23 novembre.
    const sujet = /^\/t(\d+)-/.exec(u.pathname);
    if (sujet !== null) {
      demandes.push(u.pathname);
      const rendre = () =>
        titreMuet
          ? route.fulfill({ status: 404, body: "" })
          : pageDuSujet !== null
          ? route.fulfill({ contentType: "text/html; charset=utf-8", body: pageDuSujet })
          : route.fulfill({
            contentType: "text/html; charset=utf-8",
            //  L'ENTITÉ EST DANS LE DÉCOR EXPRÈS : Forumactif écrit
            //  « L&#039;auberge », et l'afficher brut serait pire que
            //  rien.
            body:
              `<html><head><title>L&#039;auberge du pont — Wild Mystery</title></head><body></body></html>`,
          });
      if (sujetLent > 0) return setTimeout(rendre, sujetLent);
      return rendre();
    }

    return route.fulfill({ status: 404, body: "" });
  });

  //  LE LAISSEZ-PASSER DÉJÀ RANGÉ, s'il y en a un. `"perime"` est le cas
  //  de la visite du lendemain : le jeton est mort, celui de
  //  rafraîchissement est bon, et la page doit le remplacer sans rien
  //  demander à la joueuse.
  if (laissez !== null) {
    const expireLe = laissez === "perime" ? Date.now() - 1000 : Date.now() + 3_600_000;
    await q.addInitScript(
      (v) => localStorage.setItem("wm.carnet.laissez", v),
      JSON.stringify({
        jeton: autreAdresse === null
          ? JETON
          : `aaa.${btoa(JSON.stringify({ email: autreAdresse }))}.ccc`,
        rafraichir: RAFRAICHIR,
        expireLe,
      }),
    );
  }

  if (!visite) {
    await q.addInitScript(() => localStorage.setItem("wm.carnet.visite-vue", "1"));
  }

  await q.goto(ADRESSE + fragment, { waitUntil: "load" });
  await q.waitForTimeout(900);
  return { q, appels, usages, demandes, jetonsVus, lesBrouillons: () => brouillonsVus };
}

// ── 1 · la liaison, une fois ────────────────────────────────────────

{
  //  ── LE FILET DE DÉSACCORD ─────────────────────────────────────────
  //
  //  Le 3 novembre : page neuve collée sur le forum, script de la
  //  veille servi par Pages. Le script ne savait pas ouvrir le bloc que
  //  la page avait — écran vide, pas une phrase, et une demi-heure à
  //  chercher une panne qui n'existait pas. Ces trois mesures sont
  //  là pour que ça ne se reproduise plus en silence.
  //
  //  CELLE-CI D'ABORD : LE FILET NE DOIT PAS SE DÉCLENCHER À TORT. Un
  //  filet qui parle quand tout va bien est pire que pas de filet.
  const { q } = await monter();
  //  ── « SUGGÉRER UNE IDÉE », DANS LA BARRE ET EN BAS DE L'ONGLET ─────
  //
  //  24 décembre, validé sur aperçu : une entrée dans la barre de
  //  gauche, sous « Les annexes », et une ligne en bas de chaque onglet.
  {
    const sugg = await q.evaluate(() => {
      const entree = [...document.querySelectorAll("a.wm-carnet__onglet")]
        .find((a) => a.getAttribute("href") === "/t997-faq-suggestions");
      const ligne = document.querySelector(".wm-carnet__suggestion");
      const bouton = ligne?.querySelector("a");
      const page = [...document.querySelectorAll(".wm-carnet__onglet-page")]
        .find((x) => !x.hidden && getComputedStyle(x).display !== "none");
      const rl = ligne?.getBoundingClientRect();
      const rp = page?.getBoundingClientRect();
      const mot = entree?.querySelector(".wm-carnet__onglet-mot");
      return {
        entree: entree !== undefined,
        mot: mot?.textContent ?? null,
        motEntier: mot ? mot.scrollWidth <= mot.clientWidth + 1 : false,
        sousLesAnnexes: entree?.closest("li")?.previousElementSibling?.textContent.trim() ??
          null,
        visible: ligne ? getComputedStyle(ligne).display !== "none" : false,
        lien: bouton?.getAttribute("href") ?? null,
        sousLaPage: rl && rp ? rl.top >= rp.bottom - 1 : false,
      };
    });
    dire(
      "« Suggérer une idée » est dans la barre, sous « Les annexes », et son mot tient",
      sugg.entree && sugg.mot === "Suggérer une idée" && sugg.motEntier &&
        sugg.sousLesAnnexes === "Les annexes",
      JSON.stringify(sugg),
    );
    dire(
      "et la ligne du bas se voit sous l'onglet ouvert, vers le sujet 997",
      sugg.visible && sugg.sousLaPage && sugg.lien === "/t997-faq-suggestions",
      JSON.stringify(sugg),
    );
    //  ET D'UN ONGLET À L'AUTRE, ELLE SUIT : on ouvre « Mes boîtes ».
    await q.evaluate(() => {
      location.hash = "#mes-boites";
    });
    await q.waitForTimeout(300);
    const ailleurs = await q.evaluate(() => {
      const ligne = document.querySelector(".wm-carnet__suggestion");
      const page = document.querySelector('[data-wm-carnet-page="mes-boites"]');
      return {
        pageOuverte: page !== null && getComputedStyle(page).display !== "none" && !page.hidden,
        sousLaPage:
          ligne.getBoundingClientRect().top >= page.getBoundingClientRect().bottom - 1,
      };
    });
    dire(
      "elle suit l'onglet qu'on ouvre",
      ailleurs.pageOuverte && ailleurs.sousLaPage,
      JSON.stringify(ailleurs),
    );
    await q.evaluate(() => {
      location.hash = "";
    });
    await q.waitForTimeout(200);
    //  CARNET PAS PRÊT, PAS DE LIGNE : elle se cache avec les pages.
    const dehors = await q.evaluate(() => {
      const racine = document.querySelector(".wm-carnet");
      const avant = racine.getAttribute("data-wm-etat");
      racine.setAttribute("data-wm-etat", "dehors");
      const cachee =
        getComputedStyle(document.querySelector(".wm-carnet__suggestion")).display === "none" &&
        getComputedStyle(document.querySelector(".wm-carnet__suggerer")).display === "none";
      racine.setAttribute("data-wm-etat", avant);
      return cachee;
    });
    dire(
      "tant que le carnet n'est pas prêt, ni la ligne ni l'entrée de la barre ne s'affichent",
      dehors === true,
    );
  }
  const vu = await q.evaluate(() => ({
    etat: document.querySelector(".wm-carnet")?.getAttribute("data-wm-etat") ?? null,
    souci: document.querySelector("[data-wm-carnet-souci]")?.textContent?.trim() ?? "",
  }));
  dire(
    "QUAND LES DEUX SONT D'ACCORD, LE FILET SE TAIT",
    vu.etat === "pret" && vu.souci === "",
    JSON.stringify(vu),
  );
  await q.close();
}

for (
  const [cas, attendu] of [["vieux", /ne s'est pas charg/i], [
    "absent",
    /ne s'est pas charg/i,
  ], ["autre", /pas de la m[êe]me version/i]]
) {
  //  ET QUAND ILS NE LE SONT PAS, LA PAGE LE DIT. Trois façons de ne
  //  pas l'être : le script d'avant le contrat, le script qui ne
  //  descend pas du tout, et celui d'une version qu'on ne connaît pas.
  //  Les deux premières se disent pareil — pour la personne qui lit,
  //  c'est le même geste : recharger, puis prévenir le staff.
  const { q } = await monter({ script: cas });
  const vu = await q.evaluate(() => ({
    etat: document.querySelector(".wm-carnet")?.getAttribute("data-wm-etat") ?? null,
    souci: document.querySelector("[data-wm-carnet-souci]")?.textContent?.trim() ?? "",
  }));
  dire(
    `UN SCRIPT « ${cas.toUpperCase()} » NE LAISSE PAS UN ÉCRAN VIDE`,
    vu.etat === "dehors" && attendu.test(vu.souci),
    JSON.stringify({ cas, ...vu }),
  );
  await q.close();
}

{
  //  LA PREMIÈRE VISITE. « C'est la première chose à faire quand on
  //  arrive dans le carnet de bord. » Rien n'est demandé au jeu : sans
  //  laissez-passer il n'y a rien à demander.
  const { q, appels } = await monter({ laissez: null });
  const vu = await q.evaluate(() => ({
    etat: document.querySelector(".wm-carnet")?.getAttribute("data-wm-etat") ?? null,
    lierOuvert: document.querySelector("[data-wm-carnet-lier]")?.hidden === false,
    champ: document.querySelector("[data-wm-carnet-liaison] input") !== null,
  }));
  dire(
    "SANS LIAISON, LA PAGE PROPOSE DE LIER ET NE DEMANDE RIEN AU JEU",
    vu.etat === "dehors" && vu.lierOuvert && vu.champ && appels.length === 0,
    JSON.stringify({ ...vu, appels: appels.length }),
  );

  //  ── L'ONBOARDING DIT À QUOI SERT LE CARNET, AVANT DE DEMANDER ────
  //
  //  « Il faut vraiment que l'onboarding serve à expliquer à quoi il
  //  sert, comment on lie son compte » — 18 novembre. La page
  //  demandait une adresse e-mail sans s'être présentée : un titre,
  //  un champ, et c'est tout.
  //
  //  ── L'ORDRE A CHANGÉ LE 18 NOVEMBRE, ET DANS L'AUTRE SENS ──────
  //
  //  « L'action de lier son compte à gauche, et à droite comprendre à
  //  quoi ça sert. Comme quand on arrive sur la connexion d'un
  //  nouveau site. »
  //
  //  La présentation était AVANT le formulaire, et ce harnais
  //  l'exigeait. Deux colonnes maintenant : le formulaire en premier
  //  dans le balisage — c'est ce qu'on vient faire —, la présentation
  //  à sa droite. Au téléphone les colonnes s'empilent et l'ordre du
  //  balisage devient l'ordre à l'écran, d'où le sens choisi.
  //
  //  ON MESURE LES DEUX CHOSES : l'ordre du document, et la position
  //  RÉELLE à l'écran. La première sans la seconde laisserait passer
  //  une grille qui remet la présentation à gauche.
  const onb = await q.evaluate(() => {
    const pres = document.querySelector("[data-wm-carnet-presentation]");
    const form = document.querySelector("[data-wm-carnet-liaison]");
    const spam = document.querySelector("[data-wm-carnet-lier-spam]");
    const tout = document.querySelector(".wm-carnet__dehors")?.textContent ?? "";
    if (pres === null || form === null) return null;
    return {
      presentationVisible: pres.hidden === false &&
        pres.getBoundingClientRect().height > 0,
      atouts: pres.querySelectorAll(".wm-carnet__atout").length,
      //  APRÈS LE FORMULAIRE, dans l'ordre du document.
      apresLeChamp: (pres.compareDocumentPosition(form) &
        Node.DOCUMENT_POSITION_PRECEDING) !== 0,
      //  ET À SA DROITE À L'ÉCRAN, sur la même ligne : deux blocs
      //  l'un sous l'autre ne sont pas deux colonnes.
      aDroite: Math.round(pres.getBoundingClientRect().left) >
        Math.round(form.getBoundingClientRect().right),
      surLaMemeLigne: Math.abs(
        Math.round(pres.getBoundingClientRect().top) -
          Math.round(
            document.querySelector("[data-wm-carnet-lier]").getBoundingClientRect().top,
          ),
      ) <= 8,
      spamVisible: spam !== null && spam.getBoundingClientRect().height > 0,
      //  ── LES DEUX COLONNES FINISSENT SUR LA MÊME LIGNE ────────
      //
      //  « Fais en sorte que la colonne de gauche fasse la même
      //  hauteur que la colonne de droite », 19 novembre. C'est la
      //  rangée des deux encadrés qui absorbe ce qui reste sous la
      //  carte ; sans elle la page se terminait en escalier.
      //
      //  ON MESURE LES BAS, pas les hauteurs : deux colonnes de même
      //  hauteur qui ne partiraient pas du même haut finiraient
      //  quand même décalées.
      memeBas: (() => {
        const g = document.querySelector(".wm-carnet__geste");
        if (g === null) return null;
        return Math.abs(
          Math.round(g.getBoundingClientRect().bottom) -
            Math.round(pres.getBoundingClientRect().bottom),
        );
      })(),
      //  ── LE CHAMP ET SON BOUTON SUR UNE LIGNE ─────────────────
      //
      //  Ils étaient empilés. Le bouton est à droite du champ, et les
      //  deux se recouvrent verticalement — un bouton passé à la
      //  ligne les laisserait « à droite » au sens du document et
      //  l'un sous l'autre à l'écran.
      champEtBouton: (() => {
        const i = document.querySelector("[data-wm-carnet-liaison] input");
        const b = document.querySelector("[data-wm-carnet-liaison] button");
        if (i === null || b === null) return null;
        const ri = i.getBoundingClientRect();
        const rb = b.getBoundingClientRect();
        return {
          aDroite: Math.round(rb.left) >= Math.round(ri.right),
          seRecouvrent: rb.top < ri.bottom && ri.top < rb.bottom,
        };
      })(),
      //  LES QUATRE CHOSES QU'ELLE A DICTÉES, cherchées dans le texte
      //  rendu — pas dans la source : c'est ce que la joueuse lit.
      //  « VALIDATION » AUTANT QUE « VALIDÉ » : la condition était une
      //  phrase — « il faut que ton personnage soit validé » — et elle
      //  est devenue le titre de la première étape, « Attends ta
      //  validation ». C'est la même chose dite, et c'est elle qu'on
      //  cherche, pas une forme du verbe.
      ditLaValidation: /valid(é|ation)/i.test(tout),
      ditLesSpams: /spams?/i.test(tout),
      ditLeStaff: /staff/i.test(tout),
      ditLaBase: /base de données/i.test(tout),
    };
  });
  dire(
    "LA PRÉSENTATION EST LÀ, ET APRÈS LE FORMULAIRE DANS LE BALISAGE",
    onb !== null && onb.presentationVisible && onb.apresLeChamp && onb.atouts >= 6,
    JSON.stringify(
      onb && {
        visible: onb.presentationVisible,
        atouts: onb.atouts,
        apres: onb.apresLeChamp,
      },
    ),
  );
  dire(
    "ET ELLE EST BIEN À DROITE, SUR LA MÊME LIGNE — deux colonnes, pas deux étages",
    onb?.aDroite === true && onb?.surLaMemeLigne === true,
    JSON.stringify(onb && { aDroite: onb.aDroite, memeLigne: onb.surLaMemeLigne }),
  );
  dire(
    "ELLE DIT LA VALIDATION, LES SPAMS, LE STAFF, ET D'OÙ VIENNENT LES DONNÉES",
    onb !== null && onb.ditLaValidation && onb.ditLesSpams && onb.ditLeStaff &&
      onb.ditLaBase,
    JSON.stringify(
      onb && {
        validation: onb.ditLaValidation,
        spams: onb.ditLesSpams,
        staff: onb.ditLeStaff,
        base: onb.ditLaBase,
      },
    ),
  );
  dire(
    "et l'encart des spams se voit sans avoir à chercher",
    onb?.spamVisible === true,
    String(onb?.spamVisible),
  );
  dire(
    "LES DEUX COLONNES FINISSENT SUR LA MÊME LIGNE",
    onb !== null && onb.memeBas !== null && onb.memeBas <= 2,
    `${onb?.memeBas} px d'écart entre les deux bas`,
  );
  dire(
    "ET LE CHAMP ET SON BOUTON TIENNENT SUR UNE LIGNE",
    onb?.champEtBouton?.aDroite === true &&
      onb?.champEtBouton?.seRecouvrent === true,
    JSON.stringify(onb?.champEtBouton),
  );
  //  UNE PHOTO DE L'ONBOARDING. C'est une page qu'on lit : sa
  //  hiérarchie et sa longueur se regardent, elles ne se comptent pas.
  if (Deno.args.includes("--photo")) {
    const bloc = await q.$(".wm-carnet__dehors");
    if (bloc !== null) await bloc.screenshot({ path: `${R}carnet-onboarding.png` });
    console.log("photo : carnet-onboarding.png");
  }
  await q.close();
}

{
  //  LE FORMULAIRE ENVOIE LE LIEN, et l'adresse de retour est celle de
  //  la page — Supabase exige qu'elle soit déclarée dans la
  //  configuration du projet, donc une adresse inventée ferait refuser
  //  l'envoi sans qu'on sache pourquoi.
  const { q, appels } = await monter({ laissez: null });
  await q.fill("[data-wm-carnet-liaison] input", "callie+1@exemple.fr");
  await q.click("[data-wm-carnet-liaison] button");
  await q.waitForTimeout(300);
  const dit = await q.evaluate(() =>
    document.querySelector("[data-wm-carnet-lier-dit]")?.textContent?.trim() ?? ""
  );
  const envoi = appels.find((a) => a.ou === "otp");
  dire(
    "LE FORMULAIRE ENVOIE LE LIEN, AVEC L'ADRESSE DE RETOUR EN PARAMÈTRE D'URL",
    envoi !== undefined && envoi.corps.email === "callie+1@exemple.fr" &&
      envoi.corps.create_user === true &&
      envoi.retour === ADRESSE &&
      /bo[îi]te/i.test(dit),
    JSON.stringify({ envoi, dit }),
  );
  //  ── L'ENCADRÉ D'INFORMATION ───────────────────────────────────
  //
  //  « Précise au début quand les personnes viennent lier leur compte »,
  //  16 novembre, après qu'une joueuse est restée bloquée trois jours.
  //  Il répond aux trois questions qu'on se pose AVANT de taper quoi
  //  que ce soit : pourquoi une adresse, et si j'en change, et si j'ai
  //  plusieurs personnages.
  const encadre = await q.evaluate(() => {
    const e = document.querySelector("[data-wm-carnet-lier-info]");
    if (e === null) return null;
    //  LA CARTE NE SE TROUVE PLUS PAR `closest` : l'encadré en est
    //  SORTI le 19 novembre, il est posé dessous. On la cherche donc
    //  dans la colonne du geste, qui les tient tous les deux.
    //  LA CARTE DE LA LIAISON, PAS CELLE DE LA CONNEXION : la colonne
    //  du geste en tient deux, et un `querySelector` sur la classe
    //  rendait la première — celle qui est cachée, donc large de zéro.
    const forme = document.querySelector("[data-wm-carnet-lier] .wm-carnet__lier-forme");
    const spam = document.querySelector("[data-wm-carnet-lier-spam]");
    if (forme === null || spam === null) return null;
    const c = getComputedStyle(e);
    //  LES COULEURS SE RÉSOLVENT, elles ne se comparent pas à un nom
    //  de jeton : `var(--wm-fond-terre)` et `rgb(…)` ne correspondent
    //  jamais.
    const sonde = document.createElement("span");
    sonde.style.color = "var(--wm-fond-terre)";
    e.appendChild(sonde);
    const terre = getComputedStyle(sonde).color;
    sonde.style.color = "var(--wm-accent-primaire)";
    const accent = getComputedStyle(sonde).color;
    sonde.remove();
    return {
      fond: c.backgroundColor,
      terre,
      titre: getComputedStyle(e.querySelector(".wm-info__titre")).color,
      accent,
      icone: e.querySelector(".wm-info__icone") !== null,
      //  ── SOUS LA CARTE, ET CÔTE À CÔTE ───────────────────────
      //
      //  Il était à la droite du formulaire, puis dessous et à sa
      //  largeur. Depuis le 19 novembre les deux encadrés sont
      //  SORTIS de la carte et se partagent la ligne sous elle.
      //
      //  L'ORDRE DE LECTURE NE CHANGE PAS pour autant : on lit le
      //  formulaire, puis pourquoi il demande une adresse.
      sousLaCarte: Math.round(e.getBoundingClientRect().top) >=
        Math.round(forme.getBoundingClientRect().bottom) - 2,
      //  ET LES DEUX SE PARTAGENT LA LIGNE : même haut, le second à
      //  droite du premier, et chacun la moitié de la carte au gap
      //  près. Trois mesures, parce qu'un seul `top` égal laisserait
      //  passer deux encadrés superposés.
      cotACote: Math.abs(
            Math.round(e.getBoundingClientRect().top) -
              Math.round(spam.getBoundingClientRect().top),
          ) <= 2 &&
        Math.round(spam.getBoundingClientRect().left) >=
          Math.round(e.getBoundingClientRect().right),
      largeurs: [
        Math.round(e.getBoundingClientRect().width),
        Math.round(spam.getBoundingClientRect().width),
        Math.round(forme.getBoundingClientRect().width),
      ],
      demiLargeur: Math.abs(
        e.getBoundingClientRect().width +
          spam.getBoundingClientRect().width -
          forme.getBoundingClientRect().width,
      ) <= 24,
      dit: e.textContent.replace(/\s+/g, " ").trim(),
    };
  });
  dire(
    "LES DEUX ENCADRÉS SONT SOUS LA CARTE, ET CÔTE À CÔTE",
    encadre !== null && encadre.sousLaCarte && encadre.cotACote &&
      encadre.demiLargeur && encadre.icone,
    JSON.stringify({ ...encadre, dit: (encadre?.dit ?? "").slice(0, 40) }),
  );
  dire(
    "il prend le marron de la charte, et garde le bleu sur son titre",
    //  Le fond bleu a été mesuré puis abandonné : fondu dans une
    //  surface chaude, il tombait à 1 % de saturation en thème
    //  sombre — du gris, pas du bleu.
    encadre !== null && encadre.fond === encadre.terre &&
      encadre.titre === encadre.accent,
    JSON.stringify({
      fond: encadre?.fond,
      terre: encadre?.terre,
      titre: encadre?.titre,
      accent: encadre?.accent,
    }),
  );
  dire(
    "et il répond aux trois questions qu'on se pose avant de taper",
    encadre !== null && /cl[ée] de liaison/i.test(encadre.dit) &&
      /pr[ée]viens-nous/i.test(encadre.dit) &&
      /tous d'un coup/i.test(encadre.dit) && /mail\+perso/i.test(encadre.dit),
    (encadre?.dit ?? "").slice(0, 200),
  );
  dire(
    "ET IL DIT DE REGARDER DANS LES SPAMS — c'est là qu'il tombe",
    //  « Il vient de tomber dans les spams sur l'autre mail »,
    //  16 novembre. Un lien qui ne vaut qu'un quart d'heure et qu'on
    //  cherche dans la mauvaise boîte est un lien perdu. La phrase le
    //  dit maintenant, et ce contrôle fait qu'elle le dira encore.
    /spam/i.test(dit),
    dit,
  );
  //  ── ET IL FAUT REGARDER OÙ LA RÉPONSE TOMBE ────────────────────
  //
  //  « Quand les personnes viennent connecter leur compte au carnet, le
  //  texte d'erreur chevauche le bouton », 13 novembre.
  //
  //  Ce harnais lisait déjà cette phrase — mot pour mot, dans trois cas
  //  — et n'a rien vu : il vérifiait CE QU'ELLE DIT, jamais OÙ ELLE
  //  TOMBE. Une phrase juste, posée sur le bouton qu'elle commente.
  const place = await q.evaluate(() => {
    const b = document.querySelector("[data-wm-carnet-liaison] button");
    const d = document.querySelector("[data-wm-carnet-lier-dit]");
    const rb = b.getBoundingClientRect(), rd = d.getBoundingClientRect();
    return {
      basDuBouton: Math.round(rb.bottom),
      hautDuTexte: Math.round(rd.top),
      ecart: Math.round(rd.top - rb.bottom),
      margeHaute: getComputedStyle(d).marginTop,
    };
  });
  dire(
    "LA RÉPONSE SE POSE SOUS LE BOUTON, PAS DESSUS",
    place.ecart >= 0,
    JSON.stringify(place),
  );
  dire(
    "et elle respire un peu",
    place.ecart >= 8,
    JSON.stringify(place),
  );
  dire(
    "et le corps ne porte QUE ce que l'API lit — un champ de plus serait jeté en silence",
    envoi !== undefined && Object.keys(envoi.corps).sort().join() === "create_user,email",
    JSON.stringify(Object.keys(envoi?.corps ?? {})),
  );
  await q.close();
}

{
  //  UNE ADRESSE QUE LE SERVICE DE MAIL REFUSE N'EST PAS UNE PANNE DU
  //  JEU. Le service par défaut de Supabase ne livre qu'aux adresses de
  //  l'équipe du projet : tant qu'un SMTP n'est pas branché, une
  //  joueuse recevrait « réessaie dans un moment » pour un réglage qui
  //  ne se réparera jamais tout seul.
  const { q } = await monter({ laissez: null, otp: "non-autorisee" });
  await q.fill("[data-wm-carnet-liaison] input", "joueuse@exemple.fr");
  await q.click("[data-wm-carnet-liaison] button");
  await q.waitForTimeout(300);
  const dit = await q.evaluate(() =>
    document.querySelector("[data-wm-carnet-lier-dit]")?.textContent?.trim() ?? ""
  );
  dire(
    "UNE ADRESSE REFUSÉE PAR LE SERVICE DE MAIL ENVOIE VERS LE STAFF",
    /staff/i.test(dit) && !/r[ée]essaie/i.test(dit),
    JSON.stringify({ dit }),
  );
  await q.close();
}

{
  //  ET UN AUTRE REFUS PORTE SON CODE DANS LA PAGE. Celle qui tient le
  //  forum n'ouvre pas la console avant de dire « ça ne marche pas » :
  //  sans le code, la réponse est un aller-retour de plus. C'est la
  //  leçon de ce matin, écrite en mesure.
  const { q } = await monter({ laissez: null, otp: "refus" });
  await q.fill("[data-wm-carnet-liaison] input", "joueuse@exemple.fr");
  await q.click("[data-wm-carnet-liaison] button");
  await q.waitForTimeout(300);
  const dit = await q.evaluate(() =>
    document.querySelector("[data-wm-carnet-lier-dit]")?.textContent?.trim() ?? ""
  );
  dire(
    "UN REFUS INATTENDU DIT SON CODE, PAS SEULEMENT « RÉESSAIE »",
    /400/.test(dit) && /validation_failed/.test(dit),
    JSON.stringify({ dit }),
  );
  await q.close();
}

{
  //  LE DÉBIT BRIDÉ A SON PROPRE MOT. Le service de mail par défaut de
  //  Supabase ne passe que quelques messages par heure : dire « lien
  //  envoyé » ferait attendre un mail qui ne viendra pas.
  const { q } = await monter({ laissez: null, otp: "trop-vite" });
  await q.fill("[data-wm-carnet-liaison] input", "callie@exemple.fr");
  await q.click("[data-wm-carnet-liaison] button");
  await q.waitForTimeout(300);
  const dit = await q.evaluate(() =>
    document.querySelector("[data-wm-carnet-lier-dit]")?.textContent?.trim() ?? ""
  );
  dire(
    "TROP DE DEMANDES SE DIT AUTREMENT QU'UN LIEN ENVOYÉ",
    /attends/i.test(dit) && !/bo[îi]te/i.test(dit),
    JSON.stringify({ dit }),
  );
  await q.close();
}

{
  //  LE RETOUR DU MAIL. On lie, puis on ouvre, et le fragment DISPARAÎT
  //  de l'adresse : il ne part jamais au serveur, mais il reste dans la
  //  barre, dans l'historique et dans le lien qu'on copie pour demander
  //  de l'aide — et celui-là ouvre le carnet.
  const { q, appels } = await monter({ laissez: null, fragment: RETOUR_OK });
  const vu = await q.evaluate(() => ({
    etat: document.querySelector(".wm-carnet")?.getAttribute("data-wm-etat") ?? null,
    nom: document.querySelector("[data-wm-carnet-nom]")?.textContent?.trim() ?? "",
    adresse: location.href,
    garde: JSON.parse(localStorage.getItem("wm.carnet.laissez") ?? "null")?.jeton ?? null,
  }));
  const lie = appels.find((a) => a.ou === "lier");
  const carnet = appels.find((a) => a.ou === "carnet");
  dire(
    "AU RETOUR DU MAIL, ON LIE PUIS ON OUVRE, ET LE JETON QUITTE L'ADRESSE",
    vu.etat === "pret" && vu.nom === "Eliott Vanner" &&
      !vu.adresse.includes("access_token") && vu.garde === JETON &&
      lie?.jeton === JETON && carnet?.jeton === JETON,
    JSON.stringify({ ...vu, lie, carnet }),
  );
  await q.close();
}

{
  //  UN LIEN MORT SE DIT, et ce n'est pas une panne : cliquer celui du
  //  mail précédent arrive tout le temps.
  const { q, appels } = await monter({ laissez: null, fragment: RETOUR_MORT });
  const vu = await q.evaluate(() => ({
    lierOuvert: document.querySelector("[data-wm-carnet-lier]")?.hidden === false,
    dit: document.querySelector("[data-wm-carnet-lier-dit]")?.textContent?.trim() ?? "",
    adresse: location.href,
  }));
  dire(
    "UN LIEN MORT LE DIT, ET LA PAGE REPROPOSE LA LIAISON",
    vu.lierOuvert && /plus valable/i.test(vu.dit) && !vu.adresse.includes("error") &&
      appels.length === 0,
    JSON.stringify({ ...vu, appels: appels.length }),
  );
  await q.close();
}

{
  //  ── LA LIAISON S'APPELLE SANS ARGUMENT ────────────────────────────
  //
  //  PostgREST choisit la fonction par le nom de ses arguments : un
  //  `{"p":{}}` envoyé à `lier_mon_personnage()` ne l'appelle pas, il
  //  fait chercher une fonction qui aurait un `p`. Le 3 novembre au
  //  soir, cet appel-là n'a jamais atteint la base, et la page a
  //  pourtant annoncé « aucun personnage rattaché à cette adresse » —
  //  un verdict qu'elle n'avait aucun moyen de rendre.
  const { q, appels } = await monter({ laissez: null, fragment: RETOUR_OK });
  const lie = appels.find((a) => a.ou === "lier");
  const carnet = appels.find((a) => a.ou === "carnet");
  const etat = await q.evaluate(() =>
    document.querySelector(".wm-carnet")?.getAttribute("data-wm-etat") ?? null
  );
  dire(
    "LA LIAISON N'ENVOIE AUCUN ARGUMENT, LE CARNET EN ENVOIE UN",
    lie !== undefined && Object.keys(lie.corps).length === 0 &&
      carnet !== undefined && carnet.corps.p?.forumUserId === 42 && etat === "pret",
    JSON.stringify({ lier: lie?.corps, carnet: carnet?.corps, etat }),
  );
  await q.close();
}

{
  //  ── LE STAFF VALIDE APRÈS LA LIAISON, ET UN RECHARGEMENT SUFFIT ───
  //
  //  C'est l'ordre naturel : on se lie en arrivant, on est validée
  //  ensuite. La liaison ne tournait qu'au retour du mail, donc cette
  //  personne restait sur « pas encore validée » à chaque visite, pour
  //  toujours, sans savoir qu'il fallait redemander un lien.
  //
  //  Ici : session valable, PAS de retour de mail, et la base ne
  //  connaît personne tant que la liaison n'a pas été rejouée.
  const { q, appels } = await monter({ valideeApres: true });
  const vu = await q.evaluate(() => ({
    etat: document.querySelector(".wm-carnet")?.getAttribute("data-wm-etat") ?? null,
    nom: document.querySelector("[data-wm-carnet-nom]")?.textContent?.trim() ?? "",
  }));
  dire(
    "VALIDÉE APRÈS S'ÊTRE LIÉE, LE CARNET S'OUVRE QUAND MÊME",
    vu.etat === "pret" && vu.nom === "Eliott Vanner" &&
      appels.filter((a) => a.ou === "lier").length === 1 &&
      appels.filter((a) => a.ou === "carnet").length === 2,
    JSON.stringify({ ...vu, appels: appels.map((a) => a.ou) }),
  );
  await q.close();
}

{
  //  ── UN RATTRAPAGE QUI ÉCHOUE NE SE TAIT PAS ───────────────────────
  //
  //  Le trou qui a coûté la soirée du 3 novembre : le rattrapage
  //  s'écrivait `if (r.ok) { … }` sans rien dans l'autre cas. Une
  //  liaison qui lève — jeton sans adresse, fonction absente parce
  //  qu'une migration manque — tombait dans le silence, et la page
  //  affichait « ce personnage n'est pas rattaché à cette connexion ».
  //  Un verdict sur la base, par-dessus une panne que j'avais cachée.
  const { q } = await monter({ valideeApres: true, refus: "RIEN_A_LIER" });
  const vu = await q.evaluate(() => ({
    etat: document.querySelector(".wm-carnet")?.getAttribute("data-wm-etat") ?? null,
    souci: document.querySelector("[data-wm-carnet-souci]")?.textContent?.trim() ?? "",
  }));
  dire(
    "UN RATTRAPAGE QUI ÉCHOUE DIT LA PANNE, PAS « PAS RATTACHÉ »",
    //  LA TOURNURE A CHANGÉ LE 16 NOVEMBRE — « aucun personnage n'est
    //  rattaché à cette adresse » — et ce contrôle la suit. Laissé sur
    //  l'ancienne, il serait passé au vert sans plus rien garder : le
    //  pire état d'un contrôle, parce qu'on le croit encore utile.
    vu.etat === "dehors" && /400/.test(vu.souci) &&
      !/rattaché à cette adresse/i.test(vu.souci),
    JSON.stringify(vu),
  );
  await q.close();
}

{
  //  ── RELIÉE AVEC UNE AUTRE ADRESSE QUE CELLE DU STAFF ──────────────
  //
  //  30 décembre : « l'adresse mail pour faire le lien marche pas ». La
  //  page disait « cette adresse » sans dire laquelle. Et la capture
  //  venait d'un téléphone, où les deux colonnes ne s'empilaient pas.
  const { q } = await monter({ autreAdresse: "autre@exemple.test" });
  const lire = () =>
    q.evaluate(() => {
      const g = document.querySelector(".wm-carnet__geste").getBoundingClientRect();
      const p = document.querySelector(".wm-carnet__presentation").getBoundingClientRect();
      return {
        dit: document.querySelector("[data-wm-carnet-lier-dit]")?.textContent ?? "",
        empile: p.top >= g.bottom,
        large: Math.round(g.width),
        deborde: document.documentElement.scrollWidth - innerWidth,
      };
    });
  const bureau = await lire();
  dire(
    "RELIÉE AVEC UNE AUTRE ADRESSE, LA PAGE DIT LAQUELLE ET QUOI FAIRE",
    bureau.dit.includes("autre@exemple.test") && /redemande un lien/.test(bureau.dit) &&
      bureau.empile === false,
    JSON.stringify(bureau),
  );
  await q.setViewportSize({ width: 360, height: 780 });
  await q.waitForTimeout(200);
  const tel = await lire();
  dire(
    "AU TÉLÉPHONE, L'ACCUEIL DU CARNET TIENT EN UNE COLONNE",
    tel.empile === true && tel.large >= 280 && tel.deborde <= 0,
    JSON.stringify({ ...tel, dit: undefined }),
  );
  if (Deno.args.includes("--photo-lien")) {
    await q.locator(".wm-carnet__dehors").screenshot({ path: "/tmp/lien-tel.png" });
    await q.setViewportSize({ width: 1440, height: 900 });
    await q.locator(".wm-carnet__dehors").screenshot({ path: "/tmp/lien-bureau.png" });
  }
  await q.close();
}

{
  //  ET ON NE REJOUE PAS LA LIAISON POUR RIEN. Une visite ordinaire qui
  //  trouve son carnet ne fait qu'un appel : la seconde chance est un
  //  rattrapage, pas une habitude.
  const { q, appels } = await monter();
  dire(
    "un carnet trouvé du premier coup ne rejoue pas la liaison",
    appels.filter((a) => a.ou === "lier").length === 0 &&
      appels.filter((a) => a.ou === "carnet").length === 1,
    JSON.stringify(appels.map((a) => a.ou)),
  );
  await q.close();
}

// ── 3 · Écrire ──────────────────────────────────────────────────────

const TROIS = [
  {
    place: 1,
    sujet_id: 1002,
    titre: "La brume ne lève pas",
    corps: "[b]Elle[/b] sortit la main",
    mots: 4,
    modifie_le: new Date(Date.now() - 4 * 60_000).toISOString(),
  },
  {
    place: 2,
    sujet_id: null,
    titre: "",
    corps: "deux mots",
    mots: 2,
    modifie_le: new Date(Date.now() - 86_400_000).toISOString(),
  },
];

{
  //  LES TROIS PLACES SONT TOUJOURS DESSINÉES, PLEINES OU VIDES. La
  //  base tient la limite à trois (`unique (joueur_id, place)`, 0032) ;
  //  l'écran la montre telle quelle, plutôt qu'une liste qui grandit et
  //  un message quand elle déborde.
  const { q } = await monter({ brouillons: TROIS });
  await q.click('[data-wm-carnet-onglet="ecrire"]');
  await q.waitForTimeout(200);
  const vu = await q.evaluate(() => ({
    places: [...document.querySelectorAll(".wm-ecrire__place-nom")].map((e) =>
      e.textContent.trim()
    ),
    //  LA BARRE DE L'ATELIER DEPUIS LE 27 DÉCEMBRE : une rangée de mise
    //  en forme (style, typo, taille, B I U S, deux couleurs, lien,
    //  image, alignements, listes…) et une rangée pour le RP.
    outils: document.querySelectorAll(
      ".wm-ecrire__rangee:not(.wm-ecrire__rangee--rp) .wm-ecrire__outil",
    ).length,
    menus: document.querySelectorAll(".wm-ecrire__outils select.wm-ecrire__choix").length,
    couleur: document.querySelectorAll(".wm-ecrire__outils .wm-ecrire__couleur").length,
    voix: [...document.querySelectorAll("[data-wm-ecrire-voix]")].map((b) =>
      b.dataset.wmEcrireVoix
    ),
    page: document.querySelector("[data-wm-ecrire-page]")?.textContent ?? "",
    corps: document.querySelector("[data-wm-ecrire-corps]")?.value ?? "",
    mots: document.querySelector("[data-wm-ecrire-mots]")?.textContent ?? "",
  }));
  dire(
    "TROIS PLACES DESSINÉES, LA PREMIÈRE OUVERTE, LA BARRE DE L'ATELIER",
    vu.places.length === 3 && vu.places[2] === "Place libre" &&
      vu.places[0] === "La brume ne lève pas" &&
      vu.outils >= 20 && vu.menus === 2 && vu.couleur === 2 &&
      vu.voix.join() === "moi,autre,pnj" && vu.page === "[b]Elle[/b] sortit la main" &&
      vu.corps === "[b]Elle[/b] sortit la main" && vu.mots === "4",
    JSON.stringify(vu),
  );
  await q.close();
}

{
  //  ── UN APPEL POUR LE CARNET, ET UN SEUL POUR LES BROUILLONS ──────
  //
  //  PLUS UN, DEPUIS LE 24 DÉCEMBRE : « Mon coin » (0160), visible dès
  //  l'arrivée sur le Dashboard. À part, parce que le forum le demande
  //  aussi, sans le carnet autour, et que le carnet s'ouvre même si lui
  //  ne répond pas.
  //
  //  La note dit « un seul appel au chargement » et « changer d'onglet
  //  ne déclenche aucune requête ». Les brouillons tiennent la
  //  première et s'écartent de la seconde : une requête la PREMIÈRE
  //  fois qu'on ouvre Écrire, et plus jamais. Les prendre dans l'appel
  //  du carnet ferait descendre trois textes de RP à quelqu'un qui
  //  vient regarder son équipe.
  const { q, appels } = await monter({ brouillons: TROIS });
  const auChargement = appels.length;
  await q.click('[data-wm-carnet-onglet="ecrire"]');
  await q.waitForTimeout(250);
  const apresEcrire = appels.length;
  await q.click('[data-wm-carnet-onglet="mon-sac"]');
  await q.click('[data-wm-carnet-onglet="ecrire"]');
  await q.click('[data-wm-carnet-onglet="mon-pokedex"]');
  await q.click('[data-wm-carnet-onglet="ecrire"]');
  await q.waitForTimeout(250);
  //  TROIS REQUÊTES À LA PREMIÈRE OUVERTURE : les brouillons, les
  //  chiffres d'écriture (0092) et la liste de ses RP, pour le menu
  //  « Répondre à un RP » (0093). Chacune a sa raison, et aucune ne
  //  revient quand on retourne sur l'onglet. Les forums, eux, sont des
  //  fichiers statiques : ils ne passent pas par la base.
  //  PLUS UNE (0192) : le chat lit le salon quand il apparaît. Il relit
  //  ensuite toutes les six secondes tant qu'on le voit — c'est un chat —,
  //  mais jamais en revenant sur l'onglet.
  //  ET LE POKÉDEX (0200) : passer sur son onglet lit les formes eues,
  //  une fois. Le chargement, lui, n'en demande toujours que trois.
  dire(
    "LE CARNET, MON COIN ET L'AVANCEMENT AU CHARGEMENT, TROIS À L'OUVERTURE D'ÉCRIRE ET LE SALON, ET PLUS RIEN",
    auChargement === 3 && apresEcrire === 7 && appels.length === 8 &&
      appels.at(-1)?.ou === "mon_pokedex_des_formes",
    JSON.stringify({ auChargement, apresEcrire, total: appels.length }),
  );
  await q.close();
}

{
  //  LE COMPTEUR NE COMPTE NI LES BALISES NI LES CITATIONS, et il le
  //  fait DANS LA PAGE — la fonction pure est mesurée ailleurs, ici on
  //  vérifie qu'elle est bien celle qui est branchée.
  const { q } = await monter({ brouillons: TROIS });
  await q.click('[data-wm-carnet-onglet="ecrire"]');
  await q.fill(
    "[data-wm-ecrire-corps]",
    "[quote]tout ce qu'elle avait dit avant[/quote][b]trois petits mots[/b]",
  );
  await q.waitForTimeout(100);
  const mots = await q.evaluate(() =>
    document.querySelector("[data-wm-ecrire-mots]")?.textContent ?? ""
  );
  dire(
    "LE COMPTEUR IGNORE LES CITATIONS ET LES BALISES",
    mots === "3",
    JSON.stringify({ mots }),
  );
  await q.close();
}

{
  //  L'ENREGISTREMENT EST DIFFÉRÉ DE DEUX SECONDES, et le filet local
  //  est immédiat. Les confondre ferait une requête par lettre ; ne
  //  garder que le différé perdrait le texte si le réseau lâche entre
  //  deux frappes.
  const { q, appels } = await monter({ brouillons: TROIS });
  await q.click('[data-wm-carnet-onglet="ecrire"]');
  await q.fill("[data-wm-ecrire-corps]", "un texte tout neuf");
  await q.waitForTimeout(400);
  const tot = {
    ecrits: appels.filter((a) => a.ou === "ecrire").length,
    local: await q.evaluate(() =>
      JSON.parse(localStorage.getItem("wm.carnet.brouillon") ?? "null")?.corps ?? null
    ),
  };
  await q.waitForTimeout(2200);
  const apres = appels.filter((a) => a.ou === "ecrire");
  dire(
    "LE FILET LOCAL EST IMMÉDIAT, L'ENREGISTREMENT ATTEND DEUX SECONDES",
    tot.ecrits === 0 && tot.local === "un texte tout neuf" &&
      apres.length === 1 && apres[0].corps.corps === "un texte tout neuf" &&
      apres[0].corps.mots === 4 && apres[0].corps.place === 1,
    JSON.stringify({ ...tot, apres: apres.length, corps: apres[0]?.corps }),
  );
  await q.close();
}

{
  //  ET IL PART AVEC LE JETON DU JOUEUR, pas avec la clé publiable. La
  //  RLS ne protège rien si la requête n'est pas authentifiée.
  const { q, appels, jetonsVus } = await monter({ brouillons: TROIS });
  await q.click('[data-wm-carnet-onglet="ecrire"]');
  await q.fill("[data-wm-ecrire-corps]", "x");
  await q.waitForTimeout(2300);
  const ecrit = appels.find((a) => a.ou === "ecrire");
  dire(
    "l'écriture porte le jeton du joueur, et le joueur_id est le sien",
    ecrit?.jeton === JETON &&
      ecrit?.corps.joueur_id === "eeee0000-0000-0000-0000-000000000001" &&
      jetonsVus.every((j) => j !== "" && !j.startsWith("sb_")),
    JSON.stringify({ jeton: ecrit?.jeton, joueur: ecrit?.corps.joueur_id }),
  );
  await q.close();
}

{
  //  UN ENREGISTREMENT REFUSÉ NE DIT PAS « ENREGISTRÉ ». C'est la
  //  faute de la soirée du 3 novembre, en plus petit : annoncer un
  //  succès qu'on n'a pas constaté. Et la phrase dit que le texte est
  //  gardé, parce que c'est vrai et que c'est ce qui rassure.
  const { q } = await monter({ brouillons: TROIS, ecriture: "refus" });
  await q.click('[data-wm-carnet-onglet="ecrire"]');
  await q.fill("[data-wm-ecrire-corps]", "du texte qui ne passera pas");
  await q.waitForTimeout(2300);
  const etat = await q.evaluate(() =>
    document.querySelector("[data-wm-ecrire-etat]")?.textContent?.trim() ?? ""
  );
  dire(
    "UN ENREGISTREMENT REFUSÉ LE DIT, ET RASSURE SUR LE TEXTE",
    /pas enregistr/i.test(etat) && /gard/i.test(etat),
    JSON.stringify({ etat }),
  );
  await q.close();
}

{
  //  UN OUTIL ENTOURE LA SÉLECTION ET LA GARDE CHOISIE : sans ça,
  //  enchaîner gras puis italique demande de re-sélectionner.
  const { q } = await monter({ brouillons: TROIS });
  await q.click('[data-wm-carnet-onglet="ecrire"]');
  await q.waitForTimeout(250);
  await q.evaluate(() => {
    document.querySelector("[data-wm-ecrire-corps]").value = "le mot juste";
    const page = document.querySelector("[data-wm-ecrire-page]");
    page.focus();
    const r = document.createRange();
    r.setStart(page.firstChild, 3);
    r.setEnd(page.firstChild, 6);
    getSelection().removeAllRanges();
    getSelection().addRange(r);
  });
  await q.click('.wm-ecrire__outil[aria-label="Gras"]');
  await q.waitForTimeout(100);
  const vu = await q.evaluate(() => ({
    texte: document.querySelector("[data-wm-ecrire-corps]").value,
    choisi: getSelection().toString(),
    page: document.querySelector("[data-wm-ecrire-page]").innerHTML,
  }));
  dire(
    "UN OUTIL ÉCRIT SA BALISE AUTOUR DE LA SÉLECTION, ET LA GARDE",
    vu.texte === "le <b>mot</b> juste" && vu.choisi === "mot",
    JSON.stringify(vu),
  );
  await q.close();
}

{
  //  ── L'ATELIER : UNE RÉPLIQUE, LE MODE CODE, LES PUCES ────────────
  //
  //  « Personnaliser les dialogues qu'on écrit » (27 décembre) : la
  //  réplique porte sa voix dans le code. Et un texte que la page ne
  //  sait pas montrer s'ouvre en code, intact.
  const { q } = await monter({
    brouillons: TROIS,
    lesRp: [
      {
        sujet_id: 1003,
        titre: "Un café, deux silences",
        etat: "en_cours",
        forum_id: null,
        dernier_auteur: "Eliott Vanner",
      },
      {
        sujet_id: 1002,
        titre: "La brume ne lève pas",
        etat: "en_cours",
        forum_id: 34,
        dernier_auteur: "Murphy",
      },
    ],
  });
  await q.click('[data-wm-carnet-onglet="ecrire"]');
  await q.waitForTimeout(250);
  await q.evaluate(() => {
    document.querySelector("[data-wm-ecrire-corps]").value = "Il dit oui.";
    const page = document.querySelector("[data-wm-ecrire-page]");
    page.focus();
    const r = document.createRange();
    r.setStart(page.firstChild, 7);
    r.setEnd(page.firstChild, 10);
    getSelection().removeAllRanges();
    getSelection().addRange(r);
  });
  await q.click('[data-wm-ecrire-voix="moi"]');
  await q.waitForTimeout(100);
  const replique = await q.evaluate(() =>
    document.querySelector("[data-wm-ecrire-corps]").value
  );
  dire(
    "UNE RÉPLIQUE PORTE SA VOIX DANS LE CODE",
    replique === 'Il dit <span data-wm-voix="moi">oui</span>.',
    JSON.stringify({ replique }),
  );
  //  « Mon texte reste comme le dialogue même en dehors des guillemets,
  //  et j'arrive pas à le remettre normalement » — 30 décembre. On tape
  //  pour de vrai, au clavier.
  const vider = () =>
    q.evaluate(() => {
      document.querySelector("[data-wm-ecrire-corps]").value = "";
      document.querySelector("[data-wm-ecrire-page]").focus();
    });
  const corps = () =>
    q.evaluate(() =>
      document.querySelector("[data-wm-ecrire-corps]").value.replaceAll("\u00a0", " ")
    );
  await vider();
  await q.click('[data-wm-ecrire-voix="moi"]');
  await q.keyboard.type("Salut");
  await q.keyboard.press("End");
  await q.keyboard.type(" dit-il.");
  await q.keyboard.press("Enter");
  await q.keyboard.type("Il part.");
  const suite = await corps();
  dire(
    "APRÈS LE GUILLEMET FERMANT, ON ÉCRIT EN TEXTE NORMAL",
    /^<span data-wm-voix="moi">«\s*Salut\s*»<\/span> dit-il\.\nIl part\.$/.test(suite) &&
      !suite.includes("\u200b"),
    JSON.stringify({ suite }),
  );
  await vider();
  await q.click('[data-wm-ecrire-voix="moi"]');
  await q.keyboard.press("End");
  for (let i = 0; i < 6; i += 1) await q.keyboard.press("Backspace");
  await q.keyboard.type("rien");
  const efface = await corps();
  dire(
    "UNE RÉPLIQUE EFFACÉE NE COLORE PLUS LA SUITE",
    efface === "rien",
    JSON.stringify({ efface }),
  );
  const choisir = (texte, de, a) =>
    q.evaluate(([texte, de, a]) => {
      document.querySelector("[data-wm-ecrire-corps]").value = texte;
      const page = document.querySelector("[data-wm-ecrire-page]");
      page.focus();
      const t = page.querySelector("span").firstChild;
      const r = document.createRange();
      r.setStart(t, de);
      r.setEnd(t, a);
      getSelection().removeAllRanges();
      getSelection().addRange(r);
    }, [texte, de, a]);
  await choisir('par<span data-wm-voix="moi">tout, oui, là</span>.', 4, 9);
  await q.waitForTimeout(50);
  const allume = await q.getAttribute('[data-wm-ecrire-voix="moi"]', "aria-pressed");
  await q.click("[data-wm-ecrire-normal]");
  const rendu = await corps();
  await choisir('par<span data-wm-voix="moi">tout</span>.', 0, 4);
  await q.click('[data-wm-ecrire-voix="moi"]');
  const defait = await corps();
  dire(
    "« TEXTE NORMAL » NE REND QUE LA SÉLECTION, et recliquer la voix la défait",
    rendu ===
        'par<span data-wm-voix="moi">tout</span>, oui<span data-wm-voix="moi">, là</span>.' &&
      defait === "partout." && allume === "true",
    JSON.stringify({ rendu, defait, allume }),
  );
  if (Deno.args.includes("--photo-atelier")) {
    await q.locator(".wm-ecrire__cadre").screenshot({ path: "/tmp/atelier.png" });
  }
  await q.evaluate(() => {
    document.querySelector("[data-wm-ecrire-corps]").value =
      '<div class="cadre"><table><tr><td>a</td></tr></table></div>';
  });
  await q.waitForTimeout(100);
  const code = await q.evaluate(() => ({
    enCode: document.querySelector("[data-wm-ecrire-cadre]").hasAttribute("data-wm-code"),
    pageCachee:
      getComputedStyle(document.querySelector("[data-wm-ecrire-page]")).display === "none",
    texteVu:
      document.querySelector("[data-wm-ecrire-corps]").getBoundingClientRect().height > 100,
    dit: document.querySelector(".wm-ecrire__atelier-dit")?.textContent ?? "",
    valeur: document.querySelector("[data-wm-ecrire-corps]").value,
  }));
  dire(
    "UN TEXTE EN CODE S'OUVRE EN MODE CODE, SANS RIEN PERDRE",
    code.enCode && code.pageCachee && code.texteVu && /mode code/.test(code.dit) &&
      code.valeur.includes("<table>"),
    JSON.stringify(code),
  );
  const puces = await q.evaluate(() => ({
    puces: document.querySelectorAll("[data-wm-ecrire-puce]").length,
    premiere:
      document.querySelector("[data-wm-ecrire-puce] .wm-ecrire__puce-dit")?.textContent ?? "",
    rien: document.querySelector(".wm-ecrire__puce-rien") !== null,
    gestes: document.querySelectorAll("[data-wm-ecrire-pour-geste]").length,
    rail: document.querySelector(".wm-ecrire__rail [data-wm-ecrire-session]") !== null,
  }));
  dire(
    "TU RÉPONDS À : LES RP EN PUCES, CEUX QUI ATTENDENT D'ABORD, LE SPRINT DANS LA COLONNE",
    puces.gestes === 2 && puces.rail && puces.puces === 2 && !puces.rien &&
      puces.premiere.startsWith("À répondre · Murphy a écrit"),
    JSON.stringify(puces),
  );
  await q.close();
}

{
  //  ── LA MISE EN PAGE : ALLUMER, UN MODÈLE DU FORUM, L'APERÇU, L'ENVOI
  //
  //  « Quand on a terminé, on aime bien s'occuper de la mise en page »
  //  (27 décembre). Le brouillon garde le texte tel quel ; c'est l'envoi
  //  qui habille.
  const { q, appels } = await monter({ brouillons: TROIS });
  await q.click('[data-wm-carnet-onglet="ecrire"]');
  await q.waitForTimeout(300);
  await q.evaluate(() => {
    document.querySelector("[data-wm-ecrire-corps]").value =
      'Elle attend. <span data-wm-voix="moi">« Tu viens ? »</span>';
  });
  await q.click("[data-wm-ecrire-vers-mep]");
  await q.waitForTimeout(300);
  const eteint = await q.evaluate(() => ({
    vu: !document.querySelector('[data-wm-ecrire-volet="mise-en-page"]').hidden,
    allume: document.querySelector("[data-wm-mep-allume]").getAttribute("aria-checked"),
    modeles: document.querySelectorAll("[data-wm-mep-modele]").length,
  }));
  dire(
    "LA MISE EN PAGE S'OUVRE ÉTEINTE, AVEC LES SEIZE MODÈLES DU FORUM (huit fiches de RP depuis le 28 décembre)",
    eteint.vu && eteint.allume === "false" && eteint.modeles === 16,
    JSON.stringify(eteint),
  );
  await q.click('[data-wm-mep-modele="forum:la-nuit"] .wm-mep__modele-choix');
  await q.waitForTimeout(150);
  await q.fill('[data-wm-mep-champ="lieu"]', "Le refuge");
  await q.waitForTimeout(150);
  const allume = await q.evaluate(() => ({
    allume: document.querySelector("[data-wm-mep-allume]").getAttribute("aria-checked"),
    forme: document.querySelector('[data-wm-mep-forme][aria-pressed="true"]')?.dataset
      .wmMepForme,
    apercu: document.querySelector("[data-wm-mep-apercu] .wm-rpm")?.className ?? "",
    lieu: document.querySelector("[data-wm-mep-apercu] .wm-rpm__infos")?.textContent ?? "",
    bulle: document.querySelector("[data-wm-mep-apercu] .wm-rpm__bulle") !== null,
    texte: document.querySelector("[data-wm-ecrire-corps]").value,
  }));
  dire(
    "UN MODÈLE ALLUME LA MISE EN PAGE, ET L'APERÇU EST CELUI DU FORUM",
    allume.allume === "true" && allume.forme === "nuit" && /wm-rpm--nuit/.test(allume.apercu) &&
      allume.lieu.includes("Le refuge") && allume.bulle &&
      allume.texte === 'Elle attend. <span data-wm-voix="moi">« Tu viens ? »</span>',
    JSON.stringify(allume),
  );
  await q.waitForTimeout(2300);
  const ecrit = appels.filter((a) => a.ou === "ecrire" && a.corps?.mise_en_page).pop();
  dire(
    "   et le brouillon la garde à côté du texte, qui ne change pas",
    ecrit?.corps?.mise_en_page?.forme === "nuit" &&
      ecrit?.corps?.mise_en_page?.tete?.lieu === "Le refuge" &&
      ecrit?.corps?.corps === 'Elle attend. <span data-wm-voix="moi">« Tu viens ? »</span>',
    JSON.stringify(ecrit?.corps ?? null).slice(0, 300),
  );
  await q.evaluate(() => {
    globalThis.open = () => null;
    document.querySelector('[data-wm-ecrire-onglet="texte"]').click();
    document.querySelector("[data-wm-ecrire-envoyer]").click();
  });
  await q.waitForTimeout(150);
  const parti = await q.evaluate(() => {
    const brut = localStorage.getItem("wm.carnet.passation") ??
      Object.keys(localStorage).map((k) => localStorage.getItem(k)).find((v) =>
        v?.includes("wm-rpm")
      ) ?? "";
    return brut;
  });
  dire(
    "À L'ENVOI, LE TEXTE PART HABILLÉ",
    /wm-rpm wm-rpm--nuit/.test(parti) && /wm-rpm__bulle/.test(parti),
    parti.slice(0, 200),
  );
  await q.close();
}

{
  //  ── LES STATS : AUJOURD'HUI, LA SEMAINE, LA SÉRIE, LES BARRES ────
  //
  //  « On aime bien se donner des objectifs d'écriture aussi. Et avoir
  //  des stats » (27 décembre). Rien n'est lu avant que le volet s'ouvre.
  const { q, appels } = await monter({
    brouillons: TROIS,
    monEcriture: {
      mots: { jour: 486, semaine: 2140 },
      rp: {},
      objectifs: { jour: 500, semaine: 3000 },
    },
  });
  await q.click('[data-wm-carnet-onglet="ecrire"]');
  await q.waitForTimeout(300);
  const avant = appels.filter((a) => a.ou === "stats").length;
  await q.click('[data-wm-ecrire-onglet="stats"]');
  await q.waitForTimeout(300);
  const vu = await q.evaluate(() => ({
    jour:
      document.querySelector('[data-wm-stats-carte="jour"] .wm-stats__chiffre')?.textContent ??
        "",
    reste: document.querySelector('[data-wm-stats-carte="jour"] .wm-stats__dit')?.textContent ??
      "",
    serie:
      document.querySelector('[data-wm-stats-carte="serie"] .wm-stats__chiffre')?.textContent ??
        "",
    cases: document.querySelectorAll(".wm-stats__case[data-wm-ecrit]").length,
    barres: document.querySelectorAll("[data-wm-stats-barre]").length,
    enCours: document.querySelectorAll("[data-wm-stats-barre][data-wm-en-cours]").length,
    total: document.querySelector("[data-wm-stats-total]")?.textContent ?? "",
    objJour: document.querySelector('[data-wm-stats-objectif="jour"]')?.value,
  }));
  dire(
    "LES STATS SE LISENT À L'OUVERTURE DU VOLET, ET DISENT LE JOUR, LA SÉRIE, TRENTE BARRES",
    avant === 0 && vu.jour.startsWith("486") && vu.jour.includes("/ 500") &&
      vu.reste === "Encore 14 mots." &&
      vu.serie.startsWith("2") && vu.cases === 5 && vu.barres === 30 && vu.enCours === 7 &&
      /41\u202f280/.test(vu.total) && /840 en 30 min/.test(vu.total) && vu.objJour === "500",
    JSON.stringify(vu),
  );
  await q.click('[data-wm-stats-vue="mois"]');
  await q.click("[data-wm-stats-tableau]");
  await q.waitForTimeout(100);
  const tableau = await q.evaluate(() => ({
    barres: document.querySelectorAll("[data-wm-stats-barre]").length,
    lignes: document.querySelectorAll("[data-wm-stats-tableau-vu] li").length,
    vu: !document.querySelector("[data-wm-stats-tableau-vu]").hidden,
  }));
  dire(
    "   douze mois, et le même chiffre en tableau",
    tableau.barres === 12 && tableau.lignes === 12 && tableau.vu,
    JSON.stringify(tableau),
  );
  await q.fill('[data-wm-stats-objectif="reponses_semaine"]', "3");
  await q.press('[data-wm-stats-objectif="reponses_semaine"]', "Tab");
  await q.waitForTimeout(150);
  const pose = appels.filter((a) => a.ou === "objectif-pose").pop();
  dire(
    "   et l'objectif de réponses par semaine part en base",
    pose?.corps?.portee === "reponses_semaine" && pose?.corps?.mots === 3,
    JSON.stringify(pose ?? null),
  );
  await q.close();
}

{
  //  ── LE CHAT : LE SALON, LE CLASSEMENT, UN SPRINT REJOINT ─────────
  //
  //  « Compter le nombre de mots écrits à la fin de la session.
  //  L'afficher auto dans le chat. Voir celui des autres. Comme le
  //  sprinto bot sur Discord » (27 décembre).
  const { q, appels } = await monter({ brouillons: TROIS });
  const auChargement = appels.filter((a) => a.ou.startsWith("chat:")).length;
  await q.click('[data-wm-carnet-onglet="ecrire"]');
  await q.waitForTimeout(400);
  const vu = await q.evaluate(() => ({
    messages: document.querySelectorAll(".wm-chat__ligne--mot").length,
    suites: document.querySelectorAll(".wm-chat__ligne--mot[data-wm-suite]").length,
    classement: [...document.querySelectorAll("[data-wm-chat-classement] .wm-chat__rang")].map((
      x,
    ) => x.textContent),
    rejoindre: document.querySelectorAll("[data-wm-chat-rejoindre]").length,
    salons: [...document.querySelectorAll("[data-wm-chat-salon]")].map((x) => x.textContent),
  }));
  dire(
    "LE CHAT NE LIT RIEN AU CHARGEMENT, PUIS MONTRE LE SALON, LE CLASSEMENT DU SPRINT ET UN SPRINT À REJOINDRE",
    auChargement === 0 && vu.messages === 2 && vu.suites === 1 && vu.classement.length === 2 &&
      /Noor.*486/.test(vu.classement[0]) && /Erin.*312/.test(vu.classement[1]) &&
      vu.rejoindre === 1 &&
      vu.salons.join("|") === "Le salon|Noor",
    JSON.stringify(vu),
  );
  await q.fill("[data-wm-chat-champ]", "Je viens !");
  await q.click("[data-wm-chat-envoyer]");
  await q.waitForTimeout(300);
  const dit = appels.filter((a) => a.ou === "chat:dire_a_l_atelier").pop();
  const affiche = await q.evaluate(() =>
    [...document.querySelectorAll(".wm-chat__texte")].map((x) => x.textContent)
  );
  dire(
    "   un message part au salon et s'affiche",
    dit?.corps?.salon === "general" && dit?.corps?.texte === "Je viens !" &&
      affiche.includes("Je viens !"),
    JSON.stringify({ dit, affiche }),
  );
  await q.click("[data-wm-chat-plus]");
  await q.fill("[data-wm-chat-cherche]", "Er");
  await q.waitForTimeout(600);
  const trouve = await q.evaluate(() =>
    [...document.querySelectorAll("[data-wm-chat-trouve]")].map((x) => x.textContent)
  );
  dire(
    "   « + un joueur » trouve un joueur validé",
    trouve.join() === "Erin",
    JSON.stringify(trouve),
  );
  await q.click('[data-wm-chat-salon="general"]');
  await q.waitForTimeout(200);

  await q.evaluate(() => {
    document.querySelector("[data-wm-ecrire-corps]").value = "un deux trois";
    document.querySelector("[data-wm-ecrire-corps]").dispatchEvent(
      new Event("input", { bubbles: true }),
    );
  });
  await q.click("[data-wm-chat-rejoindre]");
  await q.waitForTimeout(400);
  const pendant = await q.evaluate(() => ({
    chrono: !document.querySelector("[data-wm-ecrire-chrono]").hidden,
    liste: document.querySelector("[data-wm-chat-liste]").getClientRects().length > 0,
    lus: document.querySelectorAll(".wm-chat__texte").length,
  }));
  dire(
    "   rejoindre lance le chrono, et le chat reste lisible",
    pendant.chrono && pendant.liste && pendant.lus > 0,
    JSON.stringify(pendant),
  );
  //  EN FOCUS : fermé, puis ouvert d'un clic, et on y écrit.
  const voitLeChat = () =>
    q.evaluate(() =>
      document.querySelector("[data-wm-chat-liste]").getClientRects().length > 0
    );
  await q.click("[data-wm-ecrire-focus]");
  await q.waitForTimeout(100);
  const ferme = await voitLeChat();
  await q.click("[data-wm-ecrire-focus-chat]");
  await q.waitForTimeout(150);
  const place = await q.evaluate(() => {
    const c = document.querySelector("[data-wm-ecrire-chat]").getBoundingClientRect();
    const t = document.querySelector(".wm-ecrire__cadre").getBoundingClientRect();
    return {
      aCote: c.left >= t.right - 1,
      sprint: document.querySelector("[data-wm-ecrire-session]").getClientRects().length,
      deborde: document.querySelector(".wm-ecrire").scrollWidth - innerWidth,
    };
  });
  await q.fill("[data-wm-chat-champ]", "En focus");
  await q.click("[data-wm-chat-envoyer]");
  await q.waitForTimeout(250);
  const ecrit = await q.evaluate(() =>
    [...document.querySelectorAll(".wm-chat__texte")].some((x) => x.textContent === "En focus")
  );
  if (Deno.args.includes("--photo")) {
    await q.mouse.move(5, 5);
    await q.waitForTimeout(500);
    await q.screenshot({ path: "/tmp/focus-chat.png" });
    await q.setViewportSize({ width: 390, height: 844 });
    await q.screenshot({ path: "/tmp/focus-chat-tel.png" });
    await q.setViewportSize({ width: 1440, height: 1000 });
  }
  //  Au téléphone, le champ doit rester à l'écran, sans rien dessus.
  await q.setViewportSize({ width: 390, height: 844 });
  await q.waitForTimeout(200);
  const auTel = await q.evaluate(() => {
    const c = document.querySelector("[data-wm-chat-envoyer]").getBoundingClientRect();
    return document.elementFromPoint(c.left + c.width / 2, c.top + c.height / 2)
      ?.closest("[data-wm-chat-envoyer]") != null;
  });
  await q.setViewportSize({ width: 1440, height: 1000 });
  await q.click('[data-wm-ecrire-ambiance="nuit"]');
  await q.waitForTimeout(300);
  if (Deno.args.includes("--photo")) await q.screenshot({ path: "/tmp/focus-chat-nuit.png" });
  await q.click('[data-wm-ecrire-ambiance="theme"]');
  dire(
    "   EN FOCUS, « Voir le chat » l'ouvre à côté de la page, et on y écrit",
    !ferme && await voitLeChat() && place.aCote && place.sprint === 0 && place.deborde <= 0 &&
      ecrit && auTel,
    JSON.stringify({ ferme, place, ecrit, auTel }),
  );
  await q.click("[data-wm-ecrire-sortir]");
  await q.waitForTimeout(100);
  await q.evaluate(() => {
    document.querySelector("[data-wm-ecrire-corps]").value =
      "un deux trois quatre cinq six sept";
    document.querySelector("[data-wm-ecrire-corps]").dispatchEvent(
      new Event("input", { bubbles: true }),
    );
  });
  await q.waitForTimeout(4200);
  const fini = appels.filter((a) => a.ou === "chat:finir_mon_sprint").pop();
  const seul = appels.filter((a) => a.ou === "sprint-fait").length;
  const apres = await q.evaluate(() => ({
    rangs: [...document.querySelectorAll('[data-wm-chat-classement="12"] .wm-chat__rang')].map((
      x,
    ) => x.textContent),
  }));
  dire(
    "   à la fin, les mots du sprint partent au chat, pas en solo",
    fini?.corps?.sprintId === 12 && fini?.corps?.mots === 4 && seul === 0 &&
      apres.rangs.length === 1 && /Toi.*4 mots/.test(apres.rangs[0]),
    JSON.stringify({ fini, seul, apres }),
  );

  await q.click('[data-wm-ecrire-qui="ensemble"]');
  await q.click('[data-wm-ecrire-durees] [data-minutes="15"]');
  await q.waitForTimeout(300);
  const lance = appels.filter((a) => a.ou === "chat:lancer_un_sprint").pop();
  dire(
    "   « Avec les autres » annonce le sprint au chat",
    lance?.corps?.minutes === 15 && lance?.corps?.dans === 0,
    JSON.stringify(lance ?? null),
  );
  await q.close();
}

{
  //  ── SUPPRIMER UN BROUILLON DEMANDE CONFIRMATION ──────────────────
  const { q, appels } = await monter({ brouillons: TROIS });
  await q.click('[data-wm-carnet-onglet="ecrire"]');
  await q.waitForTimeout(300);
  await q.click('[data-wm-ecrire-onglet="brouillons"]');
  await q.click('[data-wm-ecrire-supprimer="2"]');
  await q.waitForTimeout(100);
  const ouverte = await q.evaluate(() => ({
    fenetre: document.querySelector("[data-wm-ecrire-confirmer]")?.open === true,
    effaces: 0,
  }));
  await q.click("[data-wm-ecrire-confirmer-non]");
  await q.waitForTimeout(100);
  const garde = appels.filter((a) => a.ou === "effacer-brouillon").length;
  await q.click('[data-wm-ecrire-supprimer="2"]');
  await q.click("[data-wm-ecrire-confirmer-oui]");
  await q.waitForTimeout(200);
  const apres = await q.evaluate(() => ({
    fenetre: document.querySelector("[data-wm-ecrire-confirmer]") !== null,
    places: [...document.querySelectorAll(".wm-ecrire__place-nom")].map((e) =>
      e.textContent.trim()
    ),
  }));
  const efface = appels.filter((a) => a.ou === "effacer-brouillon");
  dire(
    "SUPPRIMER UN BROUILLON OUVRE UNE CONFIRMATION, « GARDER » NE TOUCHE À RIEN, « SUPPRIMER » EFFACE",
    ouverte.fenetre && garde === 0 && efface.length === 1 && efface[0].place === "eq.2" &&
      !apres.fenetre && apres.places[1] === "Place libre",
    JSON.stringify({ ouverte, garde, efface, apres }),
  );
  await q.close();
}

{
  //  LE FOCUS N'EST PAS UNE PAGE : l'adresse ne change pas, le texte ne
  //  bouge pas, et ce qui n'est pas le texte disparaît.
  const { q } = await monter({ brouillons: TROIS });
  await q.click('[data-wm-carnet-onglet="ecrire"]');
  //  ── ON ATTEND QUE LE BROUILLON SOIT ARRIVÉ AVANT DE TAPER ────────
  //
  //  Le 18 novembre, une requête de plus au chargement (l'aide des
  //  pages) a décalé l'arrivée du brouillon d'une poignée de
  //  millisecondes : le harnais tapait AVANT, le brouillon se posait
  //  APRÈS, et le champ contenait les deux bouts collés. L'essai a
  //  échoué sur une mesure qu'il ne surveillait pas.
  //
  //  IL AVAIT RAISON DE TOMBER. La même course existe pour une
  //  joueuse qui ouvre « Écrire » et commence à taper tout de suite :
  //  le carnet écraserait ce qu'elle vient d'écrire. Ce n'est pas
  //  corrigé ici — le harnais ne corrige rien — mais c'est noté, et
  //  cette attente dit où regarder.
  await q.waitForFunction(
    () => (document.querySelector("[data-wm-ecrire-corps]")?.value ?? "") !== "",
    null,
    { timeout: 5000 },
  ).catch(() => soucis.push("le brouillon n'arrive pas dans le champ"));
  await q.fill("[data-wm-ecrire-corps]", "le texte de la session");
  const avant = await q.evaluate(() => location.href);
  await q.click("[data-wm-ecrire-focus]");
  await q.waitForTimeout(200);
  const vu = await q.evaluate(() => ({
    pose: document.querySelector('[data-wm-carnet-page="ecrire"]')
      ?.hasAttribute("data-wm-focus") ?? false,
    blocsVisibles:
      [...document.querySelectorAll('[data-wm-carnet-page="ecrire"] .wm-carnet__bloc')]
        .filter((e) => e.getBoundingClientRect().height > 0).length,
    texte: document.querySelector("[data-wm-ecrire-corps]")?.value ?? "",
    adresse: location.href,
  }));
  dire(
    "LE MODE FOCUS CACHE TOUT SAUF LE TEXTE, SANS CHANGER L'ADRESSE",
    vu.pose && vu.blocsVisibles === 0 && vu.texte === "le texte de la session" &&
      vu.adresse === avant,
    JSON.stringify(vu),
  );
  await q.close();
}

{
  //  LA SESSION VIT DANS LE NAVIGATEUR, ET N'EN SORT PAS. « Une session
  //  n'est pas une donnée de jeu et ne rapporte rien. »
  const { q, appels } = await monter({ brouillons: TROIS });
  await q.click('[data-wm-carnet-onglet="ecrire"]');
  //  ON ATTEND QUE L'ONGLET AIT FINI DE CHARGER AVANT DE COMPTER :
  //  sans ça, la requête des brouillons atterrit parfois pendant la
  //  mesure et la fait échouer une fois sur dix. Un test qui tombe au
  //  hasard est un test qu'on apprend à relancer sans le lire.
  await q.waitForTimeout(300);
  const avant = appels.length;
  await q.click('.wm-ecrire__duree[data-minutes="30"]');
  await q.waitForTimeout(200);
  const vu = await q.evaluate(() => ({
    dit: document.querySelector("[data-wm-ecrire-en-cours]")?.textContent?.trim() ?? "",
    choisie: document.querySelector('.wm-ecrire__duree[data-minutes="30"]')
      ?.getAttribute("aria-pressed"),
    //  CINQ DURÉES + TROIS DÉPARTS : les uns et les autres portent la
    //  même classe, parce qu'ils se lisent comme le même geste.
    durees: document.querySelectorAll("[data-wm-ecrire-durees] .wm-ecrire__duree").length,
    departs: document.querySelectorAll("[data-wm-ecrire-depart]").length,
    //  LE CHRONO EST DANS LE CADRE : « ça doit fonctionner en mode
    //  focus », et en focus il ne reste que le cadre.
    chronoDansLeCadre:
      document.querySelector("[data-wm-ecrire-cadre] [data-wm-ecrire-chrono]") !== null,
    chrono: document.querySelector("[data-wm-ecrire-chrono-temps]")?.textContent ?? "",
    chronoVu: document.querySelector("[data-wm-ecrire-chrono]")?.hidden === false,
    titre: document.title,
  }));
  dire(
    "LANCER UNE SESSION N'ENVOIE RIEN AU SERVEUR",
    appels.length === avant && /29:|30:/.test(vu.dit) && vu.choisie === "true" &&
      vu.durees === 5 && vu.departs === 3,
    JSON.stringify({ ...vu, enPlus: appels.slice(avant).map((a) => a.ou) }),
  );
  //  ── LE CHRONO SE VOIT, ET IL SE CACHE ───────────────────────────
  //
  //  « Qu'on voit le chrono ou qu'on le cache. » Et il est DANS le
  //  cadre : posé dans le bloc de session, il serait invisible
  //  exactement pendant l'heure où il sert, puisque le mode focus
  //  cache tout le reste.
  dire(
    "LE CHRONO EST DANS LE CADRE, ET IL COMPTE",
    vu.chronoDansLeCadre === true && vu.chronoVu === true && /29:|30:/.test(vu.chrono),
    JSON.stringify({ dansLeCadre: vu.chronoDansLeCadre, chrono: vu.chrono }),
  );
  //  LE TITRE DE L'ONGLET LE DIT AUSSI : c'est ce qu'on voit quand on
  //  a changé d'onglet, et c'est le cas pendant une session.
  dire(
    "   et le titre de l'onglet porte le temps qui reste",
    /✍\s*(29|30):/.test(vu.titre),
    vu.titre,
  );
  const cache = await q.evaluate(async () => {
    document.querySelector("[data-wm-ecrire-chrono-voir]").click();
    await new Promise((r) => setTimeout(r, 1200));
    return {
      vu: document.querySelector("[data-wm-ecrire-chrono]")?.hidden === false,
      mot: document.querySelector("[data-wm-ecrire-chrono-voir]")?.textContent,
      //  LE BANDEAU DU BLOC CONTINUE, LUI : cacher le chrono n'arrête
      //  pas la session, et il faut pouvoir la retrouver.
      bandeau: document.querySelector("[data-wm-ecrire-en-cours]")?.hidden === false,
    };
  });
  dire(
    "   et « Cacher le temps » le cache sans arrêter la session",
    cache.vu === false && cache.mot === "Voir le temps" && cache.bandeau === true,
    JSON.stringify(cache),
  );
  await q.close();
}

{
  //  ── PROGRAMMER UNE SESSION : L'ATTENTE SE VOIT ──────────────────
  //
  //  « Ce serait bien de pouvoir programmer une session dans X min
  //  par exemple. Ou à la prochaine heure ronde. »
  const { q } = await monter({ brouillons: TROIS });
  await q.click('[data-wm-carnet-onglet="ecrire"]');
  await q.waitForTimeout(300);
  const avant = await q.evaluate(() =>
    document.querySelector("[data-wm-ecrire-dans]").disabled
  );
  await q.click('[data-wm-ecrire-depart="dans"]');
  await q.evaluate(() => {
    document.querySelector("[data-wm-ecrire-dans]").value = "3";
  });
  await q.click('.wm-ecrire__duree[data-minutes="15"]');
  await q.waitForTimeout(200);
  const vu = await q.evaluate(() => ({
    dit: document.querySelector("[data-wm-ecrire-en-cours]")?.textContent?.trim() ?? "",
    chrono: document.querySelector("[data-wm-ecrire-chrono-temps]")?.textContent ?? "",
    titre: document.title,
    arreter: document.querySelector("[data-wm-ecrire-arreter]")?.hidden === false,
  }));
  dire(
    "LE CHAMP DES MINUTES EST GRISÉ TANT QU'ON N'A PAS CHOISI « Dans… »",
    avant === true,
    JSON.stringify({ griseAuDepart: avant }),
  );
  dire(
    "UNE SESSION PROGRAMMÉE ANNONCE SON DÉPART, ELLE NE COMPTE PAS ENCORE",
    /Départ dans 2:|Départ dans 3:/.test(vu.dit) &&
      /départ dans/.test(vu.chrono) && /⏳/.test(vu.titre) && vu.arreter === true,
    JSON.stringify(vu),
  );

  //  ── ET « À LA PROCHAINE HEURE RONDE » DIT COMBIEN ───────────────
  const ronde = await q.evaluate(async () => {
    document.querySelector('[data-wm-ecrire-depart="heure-ronde"]').click();
    await new Promise((r) => setTimeout(r, 100));
    return document.querySelector("[data-wm-ecrire-en-cours]")?.textContent?.trim() ?? "";
  });
  dire(
    "   et « à la prochaine heure ronde » dit dans combien de minutes",
    /La prochaine heure ronde est dans \d+ minutes/.test(ronde) &&
      !/dans 0 minutes/.test(ronde),
    ronde,
  );

  //  ── ARRÊTER REND LA PAGE À SON TITRE ────────────────────────────
  const arrete = await q.evaluate(async () => {
    document.querySelector('[data-wm-ecrire-depart="dans"]').click();
    document.querySelector('.wm-ecrire__duree[data-minutes="15"]').click();
    await new Promise((r) => setTimeout(r, 150));
    document.querySelector("[data-wm-ecrire-arreter]").click();
    await new Promise((r) => setTimeout(r, 150));
    return {
      titre: document.title,
      chrono: document.querySelector("[data-wm-ecrire-chrono]")?.hidden,
      bandeau: document.querySelector("[data-wm-ecrire-en-cours]")?.hidden,
    };
  });
  dire(
    "ARRÊTER REND SON TITRE À L'ONGLET, ET RANGE LE CHRONO",
    !/⏳|✍|✅/.test(arrete.titre) && arrete.chrono === true &&
      arrete.bandeau === true,
    JSON.stringify(arrete),
  );
  await q.close();
}

// ── 4 · Mon histoire ────────────────────────────────────────────────

const FICHE = {
  fiche_champ: [
    { champ: "Âge", valeur: "24 ans", affiche: true, ordre: 0 },
    { champ: "Statut marital", valeur: "séparée", affiche: false, ordre: 1 },
  ],
  fiche_description: [{
    texte: "Elle est arrivée à Rhode avec un sac trop lourd.",
    affiche: true,
    image_mode: "avatar",
    image_lien: "",
    carte_affiche: false,
  }],
  fiche_trait: [{ mot: "patiente", ordre: 0 }, { mot: "rancunière", ordre: 1 }],
  fiche_moment: [
    {
      id: "11111111-0000-0000-0000-000000000001",
      quand: "2026-06-12",
      titre: "Arrivée à Portevent",
      texte: "Descendue du bateau.",
      auto: true,
      affiche: true,
    },
    {
      id: "11111111-0000-0000-0000-000000000002",
      quand: "2026-08-16",
      titre: "La nuit sans lune",
      texte: "La scène qui a tout changé.",
      auto: false,
      affiche: true,
    },
  ],
};

{
  /*  ── CINQ PARTIES, DANS L'ORDRE DE LA FICHE (0167) ────────────────

      « "ordre des blocs" c'est pas compréhensible » · « On doit juste
      avoir le bloc d'informations et pouvoir l'afficher ou non » ·
      « on peut afficher une histoire en bloc, une chronologie ou les
      deux » — 25 décembre. Planche T.

      ON PART D'UNE FICHE SANS AUCUN BLOC : l'écran doit savoir l'ouvrir
      et poser les blocs d'origine, dont chaque partie tire son
      interrupteur.  */
  const { q, appels } = await monter({ fiche: FICHE });
  await q.click('[data-wm-carnet-onglet="mes-liens"]');
  await q.waitForTimeout(400);
  const vu = await q.evaluate(() => ({
    ancien: document.querySelector(".wm-blocs__bloc, [data-wm-blocs-ajout-genre]") !== null,
    parties: [...document.querySelectorAll("[data-wm-partie]")].map((e) => e.dataset.wmPartie),
    bascules: Object.fromEntries(
      [...document.querySelectorAll("[data-wm-partie-bascule]")].map((b) => [
        b.dataset.wmPartieBascule,
        b.getAttribute("aria-checked"),
      ]),
    ),
    mode: document.querySelector('[data-wm-histoire-montre][aria-pressed="true"]')?.dataset
      .wmHistoireMontre,
    titres: document.querySelectorAll("[data-wm-forme] input.wm-blocs__titre").length,
  }));
  dire(
    "PLUS D'ORDRE DES BLOCS : CINQ PARTIES, DANS L'ORDRE DE LA FICHE",
    !vu.ancien && vu.parties.join(" ") === "haut identite histoire liens rp" &&
      vu.titres === 0 && appels.some((a) => a.ou === "blocs-par-defaut"),
    JSON.stringify(vu),
  );
  dire(
    "chaque partie tire son interrupteur des blocs d'origine",
    vu.bascules.identite === "true" && vu.bascules.liens === "true" &&
      vu.bascules.rp === "true" && vu.mode === "deux",
    JSON.stringify({ bascules: vu.bascules, mode: vu.mode }),
  );

  //  ── LE TEXTE, LA CHRONOLOGIE, OU LES DEUX ──────────────────────
  await q.click('[data-wm-histoire-montre="texte"]');
  await q.waitForTimeout(250);
  const texteSeul = await q.evaluate(() => ({
    mode: document.querySelector('[data-wm-histoire-montre][aria-pressed="true"]')?.dataset
      .wmHistoireMontre,
    dates: document.querySelector('[data-wm-histoire-morceau="chronologie"]')?.dataset.wmEteint,
  }));
  const eteintes = appels.filter((a) =>
    a.ou === "PATCH-fiche_bloc" && a.corps?.affiche === false
  );
  dire(
    "« Le texte » éteint la chronologie, en base et à l'écran, sans la cacher du carnet",
    texteSeul.mode === "texte" && texteSeul.dates === "oui" &&
      eteintes.length === 1 && eteintes[0].vise === "b-chrono",
    JSON.stringify({ texteSeul, vise: eteintes.map((a) => a.vise) }),
  );
  await q.click('[data-wm-histoire-montre="chronologie"]');
  await q.waitForTimeout(300);
  const ecrits = appels.filter((a) =>
    a.ou === "PATCH-fiche_bloc" && "affiche" in (a.corps ?? {})
  )
    .map((a) => `${a.vise}:${a.corps.affiche}`);
  dire(
    "« La chronologie » rallume les dates et éteint le texte",
    ecrits.join(" ") === "b-chrono:false b-histoire:false b-chrono:true",
    JSON.stringify(ecrits),
  );

  //  « nous ne pouvons pas décider de ne pas afficher l'histoire » — 31
  //  décembre.
  await q.click('[data-wm-histoire-montre="rien"]');
  await q.waitForTimeout(300);
  const rien = await q.evaluate(() => ({
    mode: document.querySelector('[data-wm-histoire-montre][aria-pressed="true"]')?.dataset
      .wmHistoireMontre,
    boutons: document.querySelectorAll('[data-wm-histoire-montre="rien"]').length,
    eteints: [...document.querySelectorAll("[data-wm-histoire-morceau]")].every((m) =>
      m.dataset.wmEteint === "oui"
    ),
  }));
  const dernier = appels.filter((a) => a.ou === "PATCH-fiche_bloc").at(-1);
  dire(
    "« Rien » éteint l'histoire et la chronologie",
    rien.mode === "rien" && rien.boutons === 1 && rien.eteints &&
      dernier?.vise === "b-chrono" && dernier.corps.affiche === false,
    JSON.stringify(rien),
  );

  //  ── L'IDENTITÉ S'AFFICHE OU NON, SANS TITRE À RÉÉCRIRE ─────────
  await q.click('[data-wm-partie-bascule="identite"]');
  await q.waitForTimeout(250);
  const identite = appels.filter((a) => a.ou === "PATCH-fiche_bloc" && a.vise === "b-identite");
  dire(
    "l'interrupteur de l'identité écrit son bloc",
    identite.length === 1 && identite[0].corps.affiche === false &&
      (await q.evaluate(() =>
          document.querySelector('[data-wm-partie-bascule="identite"]')?.getAttribute(
            "aria-checked",
          )
        )) === "false",
    JSON.stringify(identite.map((a) => a.corps)),
  );

  //  ── LES RÉGLAGES DES LIENS ET DES RP ───────────────────────────
  //  CEUX DES LIENS SONT DANS « GESTION DES LIENS » (0177) : « dans la
  //  section liens, propose plutôt ces options dans l'onglet "Gestion
  //  des liens" ». La partie Liens de « La fiche » n'en garde aucun.
  const reglagesDansLaFiche = await q.evaluate(() =>
    document.querySelector('[data-wm-sous-page="fiche"] [data-wm-partie="liens"]')
      ?.querySelectorAll(
        "[data-wm-forme-choix], [data-wm-liens-colonnes], [data-wm-forme-bascule]",
      )
      .length
  );
  await q.click('[data-wm-sous="gestion"]');
  await q.click('[data-wm-liens-colonnes="3"]');
  await q.waitForTimeout(250);
  await q.click('[data-wm-sous="fiche"]');
  const colonnes = appels.filter((a) =>
    a.ou === "PATCH-fiche_bloc" && a.corps?.reglages?.colonnes !== undefined
  );
  dire(
    "choisir trois liens par ligne écrit le réglage du bloc des liens, depuis « Gestion des liens »",
    reglagesDansLaFiche === 0 && colonnes.length === 1 && colonnes[0].vise === "b-liens" &&
      colonnes[0].corps.reglages.colonnes === 3,
    JSON.stringify(colonnes.map((a) => [a.vise, a.corps.reglages])),
  );
  await q.click('[data-wm-rp-etat="cloture"]');
  await q.waitForTimeout(250);
  const etats = appels.filter((a) =>
    a.ou === "PATCH-fiche_bloc" && a.corps?.reglages?.etats !== undefined
  );
  dire(
    "cocher « Clôturé » ajoute la colonne, sans effacer les deux autres",
    etats.length === 1 && etats[0].vise === "b-rp" &&
      etats[0].corps.reglages.etats.join(" ") === "prevu en-cours cloture",
    JSON.stringify(etats.map((a) => a.corps.reglages.etats)),
  );
  await q.close();
}

{
  //  UN TEXTE D'AVANT LA 0167 SE LIT, S'ÉCRIT ET SE RETIRE, et UN GENRE
  //  QUI MANQUE SE POSE : chaque partie doit avoir son interrupteur, et
  //  rien de ce qui part dans la fiche ne doit être hors d'atteinte.
  const { q, appels } = await monter({
    fiche: FICHE,
    blocs: [
      {
        id: "b-identite",
        genre: "identite",
        titre: "",
        texte: "",
        ordre: 0,
        affiche: true,
        reglages: {},
      },
      {
        id: "b-histoire",
        genre: "histoire",
        titre: "",
        texte: "",
        ordre: 1,
        affiche: true,
        reglages: {},
      },
      {
        id: "b-texte",
        genre: "texte",
        titre: "Avant Rhode",
        texte: "Deux mots.",
        ordre: 2,
        affiche: true,
        reglages: {},
      },
      {
        id: "b-liens",
        genre: "liens",
        titre: "",
        texte: "",
        ordre: 3,
        affiche: true,
        reglages: {},
      },
      { id: "b-rp", genre: "rp", titre: "", texte: "", ordre: 4, affiche: true, reglages: {} },
    ],
  });
  await q.click('[data-wm-carnet-onglet="mes-liens"]');
  await q.waitForTimeout(500);
  const avant = await q.evaluate(() => ({
    zone: !document.querySelector("[data-wm-blocs-textes-zone]")?.hidden,
    texte: document.querySelector("[data-wm-blocs-textes] textarea")?.value,
  }));
  const pose = appels.find((a) => a.ou === "POST-fiche_bloc");
  dire(
    "un texte d'avant reste à portée, et la chronologie qui manquait se pose",
    avant.zone && avant.texte === "Deux mots." && pose?.corps?.genre === "chronologie",
    JSON.stringify({ avant, pose: pose?.corps }),
  );
  await q.evaluate(() =>
    [...document.querySelectorAll("[data-wm-blocs-textes] button")]
      .find((b) => b.textContent.trim() === "Retirer")?.click()
  );
  await q.waitForTimeout(250);
  dire(
    "et il se retire",
    appels.some((a) => a.ou === "DELETE-fiche_bloc" && a.vise === "b-texte") &&
      (await q.evaluate(() => document.querySelector("[data-wm-blocs-textes-zone]")?.hidden)),
    JSON.stringify(appels.filter((a) => a.ou === "DELETE-fiche_bloc")),
  );
  await q.close();
}

{
  //  LE JOUEUR VOIT TOUT, MASQUÉ COMPRIS. Ce sont ses interrupteurs : un
  //  écran qui cacherait les lignes masquées serait un écran où l'on ne
  //  peut plus rien rallumer. C'est la FABRIQUE de la fiche qui filtrera
  //  sur `affiche`, et c'est un autre lot.
  const { q } = await monter({ fiche: FICHE });
  await q.click('[data-wm-carnet-onglet="mes-liens"]');
  await q.waitForTimeout(300);
  const vu = await q.evaluate(() => ({
    champs: [...document.querySelectorAll(".wm-histoire__champ-nom")]
      .map((e) => e.textContent.trim()),
    mots: [...document.querySelectorAll(".wm-histoire__champ .wm-histoire__bascule")]
      .map((e) => e.textContent.trim()),
    traits: [...document.querySelectorAll(".wm-histoire__trait")].length,
    depuis: document.querySelector("[data-wm-histoire-depuis]")?.textContent?.trim(),
  }));
  dire(
    "L'ÉCRAN MONTRE AUSSI CE QUI EST MASQUÉ, ET LE DIT EN TOUTES LETTRES",
    vu.champs.length === 2 && vu.mots[0] === "affiché" && vu.mots[1] === "masqué" &&
      //  PLUS DE « DEPUIS LE … » (0168) : la chronologie raconte aussi
      //  ce qui s'est passé avant l'arrivée.
      vu.depuis === "La chronologie",
    JSON.stringify(vu),
  );
  await q.close();
}

{
  //  UNE BASCULE ÉCRIT DANS LA BASE. « Un champ masqué n'est pas caché
  //  en CSS : il ne sort pas de la base. » Si la bascule ne part pas,
  //  l'interrupteur est un décor — et quelqu'un croira avoir éteint.
  const { q, appels } = await monter({ fiche: FICHE });
  await q.click('[data-wm-carnet-onglet="mes-liens"]');
  await q.waitForTimeout(300);
  await q.click(".wm-histoire__champ:nth-child(2) .wm-histoire__bascule");
  await q.waitForTimeout(250);
  const ecrit = appels.find((a) => a.ou === "PATCH-fiche_champ");
  const mot = await q.evaluate(() =>
    document.querySelector(".wm-histoire__champ:nth-child(2) .wm-histoire__bascule")
      ?.textContent?.trim()
  );
  dire(
    "L'INTERRUPTEUR ÉCRIT `affiche` DANS LA BASE, IL NE CACHE PAS EN CSS",
    ecrit !== undefined && ecrit.corps.affiche === true &&
      /Statut/i.test(decodeURIComponent(ecrit.ou_quoi ?? "")) && mot === "affiché",
    JSON.stringify({ corps: ecrit?.corps, ou: ecrit?.ou_quoi, mot }),
  );
  await q.close();
}

{
  //  L'IMAGE D'UN MOMENT FLOTTE, À GAUCHE OU À DROITE (0172) : « en
  //  float, soit à gauche, soit à droite ». Le choix n'apparaît qu'avec
  //  une image, et il part dans la base.
  const { q, appels } = await monter({ fiche: FICHE });
  await q.click('[data-wm-carnet-onglet="mes-liens"]');
  await q.waitForTimeout(300);
  const mien = ".wm-histoire__moment--mien";
  const avant = await q.evaluate(
    (m) => document.querySelector(`${m} .wm-histoire__moment-cote`)?.hidden,
    mien,
  );
  await q.fill(`${mien} .wm-histoire__moment-image`, "https://img.test/lune.png");
  await q.dispatchEvent(`${mien} .wm-histoire__moment-image`, "change");
  await q.waitForTimeout(150);
  await q.click(`${mien} [data-wm-moment-cote="gauche"]`);
  await q.waitForTimeout(250);
  const apres = await q.evaluate((m) => ({
    cache: document.querySelector(`${m} .wm-histoire__moment-cote`)?.hidden,
    presse: [...document.querySelectorAll(`${m} [data-wm-moment-cote]`)]
      .map((b) => b.getAttribute("aria-pressed")),
  }), mien);
  const ecrit = appels.find((a) =>
    a.ou === "PATCH-fiche_moment" && "image_cote" in (a.corps ?? {})
  );
  dire(
    "L'IMAGE D'UN MOMENT CHOISIT SON CÔTÉ, ET LE CHOIX N'APPARAÎT QU'AVEC UNE IMAGE",
    avant === true && apres.cache === false &&
      apres.presse.join() === "true,false" && ecrit?.corps?.image_cote === "gauche",
    JSON.stringify({ avant, apres, corps: ecrit?.corps }),
  );
  await q.close();
}

{
  //  AU-DESSUS DE LA CHRONOLOGIE (0172) : un bandeau, un ou deux gifs,
  //  des vignettes rondes ou carrées — autant de cases que la
  //  disposition prend.
  const { q, appels } = await monter({ fiche: FICHE });
  await q.click('[data-wm-carnet-onglet="mes-liens"]');
  await q.waitForTimeout(400);
  const cases = () =>
    q.evaluate(() =>
      [...document.querySelectorAll('[data-wm-forme-champ^="chronologie_image"]')].filter((e) =>
        !e.hidden
      )
        .length
    );
  const bandeau = await cases();
  await q.click('[data-wm-forme-choix="chronologie_disposition"][data-wm-forme-valeur="gifs"]');
  await q.waitForTimeout(250);
  const gifs = await cases();
  await q.click('[data-wm-forme-choix="chronologie_disposition"][data-wm-forme-valeur="rond"]');
  await q.waitForTimeout(250);
  const ronds = await cases();
  const ecrit = appels.filter((a) =>
    a.ou === "POST-fiche_forme" && "chronologie_disposition" in (a.corps ?? {})
  ).map((a) => a.corps.chronologie_disposition);
  //  ET LE JOURNAL, RELIÉ OU LIGNÉ (0172) : le choix part dans la base.
  await q.click('[data-wm-forme-choix="journal_style"][data-wm-forme-valeur="lignee"]');
  await q.waitForTimeout(250);
  const style = appels.find((a) =>
    a.ou === "POST-fiche_forme" && "journal_style" in (a.corps ?? {})
  )?.corps?.journal_style;
  dire(
    "LE JOURNAL SE CHOISIT RELIÉ OU LIGNÉ, ET LE CHOIX PART DANS LA BASE",
    style === "lignee",
    JSON.stringify({ style }),
  );
  dire(
    "AU-DESSUS DE LA CHRONOLOGIE : UNE CASE EN BANDEAU, DEUX EN GIFS, TROIS EN RONDES",
    bandeau === 1 && gifs === 2 && ronds === 3 && ecrit.join() === "gifs,rond",
    JSON.stringify({ bandeau, gifs, ronds, ecrit }),
  );
  await q.close();
}

{
  //  UN CHAMP NEUF NAÎT AFFICHÉ (26 décembre) : « quand on ajoute un
  //  champ, il est automatiquement en affiché, pas en masqué ». Le défaut
  //  de la colonne reste masqué (0033), donc la page le DEMANDE.
  //  IL S'ÉCRIT EN LIGNE (0167) : son nom et sa valeur côte à côte.
  const { q, appels } = await monter({ fiche: FICHE });
  await q.click('[data-wm-carnet-onglet="mes-liens"]');
  await q.waitForTimeout(300);
  await q.fill("[data-wm-histoire-champ-neuf-nom]", "Métier");
  await q.fill("[data-wm-histoire-champ-neuf-valeur]", "Garde-pêche");
  await q.click("[data-wm-histoire-ajouter-champ]");
  await q.waitForTimeout(250);
  const pose = appels.find((a) => a.ou === "POST-fiche_champ");
  const mots = await q.evaluate(() =>
    [...document.querySelectorAll(".wm-histoire__champ .wm-histoire__bascule")]
      .map((e) => e.textContent.trim())
  );
  dire(
    "UN CHAMP NEUF NAÎT AFFICHÉ, ET LA PAGE LE DIT À LA BASE",
    pose !== undefined && pose.corps.champ === "Métier" &&
      pose.corps.valeur === "Garde-pêche" &&
      pose.corps.affiche === true && mots[2] === "affiché",
    JSON.stringify({ corps: pose?.corps, mots }),
  );
  await q.close();
}

{
  //  UN MOMENT ÉCRIT PAR LE JOUEUR NE SE DÉCLARE PAS `auto`. La base le
  //  refuserait (politique `not auto`, 0033) ; la page ne doit même pas
  //  essayer, sinon on découvre le refus en production.
  //  PLUS DE FENÊTRES (0167) : le moment se pose daté d'aujourd'hui, et
  //  se règle sur sa ligne.
  const { q, appels } = await monter({ fiche: FICHE });
  await q.click('[data-wm-carnet-onglet="mes-liens"]');
  await q.waitForTimeout(300);
  await q.click("[data-wm-histoire-ajouter-moment]");
  await q.waitForTimeout(250);
  const pose = appels.find((a) => a.ou === "POST-fiche_moment");
  dire(
    "UN MOMENT AJOUTÉ PAR LE JOUEUR NE SE DÉCLARE PAS DU JEU",
    pose !== undefined && pose.corps.titre === "Nouveau moment" &&
      /^\d{4}-\d{2}-\d{2}$/.test(pose.corps.quand ?? "") && pose.corps.auto === undefined,
    JSON.stringify({ corps: pose?.corps }),
  );
  await q.close();
}

{
  //  « la chronologie, on doit pouvoir écrire beaucoup de texte » (0167) :
  //  le moment du joueur s'écrit sur place, sa zone grandit, et le texte
  //  part en base après la pause de frappe.
  const { q, appels } = await monter({ fiche: FICHE });
  await q.click('[data-wm-carnet-onglet="mes-liens"]');
  await q.waitForTimeout(300);
  const zone = ".wm-histoire__moment--mien .wm-histoire__moment-zone";
  const avant = await q.evaluate((z) => document.querySelector(z)?.offsetHeight ?? 0, zone);
  const long = "La nuit est tombée sur le lac. ".repeat(60);
  await q.fill(zone, long);
  await q.waitForTimeout(2600);
  const apres = await q.evaluate((z) => ({
    haut: document.querySelector(z)?.offsetHeight ?? 0,
    max: document.querySelector(z)?.maxLength,
    jeu: document.querySelector(
      ".wm-histoire__moment:not(.wm-histoire__moment--mien) textarea",
    ),
  }), zone);
  const ecrit = appels.find((a) => a.ou === "PATCH-fiche_moment" && "texte" in (a.corps ?? {}));
  dire(
    "UN MOMENT S'ÉCRIT LONGUEMENT, SUR PLACE, ET SA ZONE GRANDIT",
    ecrit?.corps?.texte === long && apres.haut > avant && apres.max === 8000 &&
      apres.jeu === null,
    JSON.stringify({
      avant,
      apres: { ...apres, jeu: apres.jeu !== null },
      envoye: ecrit?.corps?.texte?.length,
    }),
  );
  await q.close();
}

{
  //  ET LE POINT PLEIN DIT D'OÙ VIENT LE MOMENT. La légende l'explique
  //  en mots, parce qu'une forme sans phrase ne s'apprend pas.
  const { q } = await monter({ fiche: FICHE });
  await q.click('[data-wm-carnet-onglet="mes-liens"]');
  await q.waitForTimeout(300);
  const vu = await q.evaluate(() =>
    [...document.querySelectorAll(".wm-histoire__moment")].map((e) => ({
      mien: e.classList.contains("wm-histoire__moment--mien"),
      quand: e.querySelector(".wm-histoire__moment-quand")?.textContent?.trim(),
    }))
  );
  dire(
    "le moment du jeu et celui du joueur ne se ressemblent pas",
    //  « "écrit par toi" n'est pas nécessaire » (0168) : seul le moment
    //  du jeu dit d'où il vient.
    vu.length === 2 && vu[0].mien === false && vu[1].mien === true &&
      /vient du jeu/.test(vu[0].quand ?? "") && vu[1].quand === undefined,
    JSON.stringify(vu),
  );
  await q.close();
}

// ── 4 ter · la fiche se remplit comme la présentation (0168) ────────

{
  //  « on doit pouvoir aussi en supprimer » : un champ se retire.
  const { q, appels } = await monter({ fiche: FICHE });
  await q.click('[data-wm-carnet-onglet="mes-liens"]');
  await q.waitForTimeout(300);
  await q.click('.wm-histoire__champ-oter[aria-label="Retirer le champ « Statut marital »"]');
  await q.waitForTimeout(200);
  const ote = appels.find((a) => a.ou === "DELETE-fiche_champ");
  dire(
    "UN CHAMP SE RETIRE",
    ote !== undefined && ote.ou_quoi.includes(encodeURIComponent("Statut marital")) &&
      (await q.evaluate(() => document.querySelectorAll(".wm-histoire__champ").length)) === 1,
    JSON.stringify(ote),
  );

  //  « on a souvent pas la date exacte » : les flèches rangent.
  await q.click('.wm-histoire__moment-fleche[aria-label^="Descendre"]');
  await q.waitForTimeout(200);
  const ordres = appels.filter((a) =>
    a.ou === "PATCH-fiche_moment" && "ordre" in (a.corps ?? {})
  );
  dire(
    "LES FLÈCHES RANGENT LES MOMENTS, DES DEUX CÔTÉS",
    ordres.length === 2 && ordres[0].corps.ordre !== ordres[1].corps.ordre &&
      (await q.evaluate(() =>
        document.querySelector(".wm-histoire__moment")?.classList.contains(
          "wm-histoire__moment--mien",
        )
      )),
    JSON.stringify(ordres.map((a) => a.corps)),
  );
  dire(
    "le moment du joueur dit son époque en mots, pas une date",
    await q.evaluate(() => {
      const c = document.querySelector(".wm-histoire__moment--mien .wm-histoire__moment-date");
      return c !== null && c.type === "text";
    }),
  );
  await q.close();
}

{
  //  « dans identité, où sont les champs de la présentation ? » Une
  //  fiche sans champ reçoit les neuf, masqués.
  const { q, appels } = await monter({ fiche: { ...FICHE, fiche_champ: [] } });
  await q.click('[data-wm-carnet-onglet="mes-liens"]');
  await q.waitForTimeout(400);
  const pose = appels.find((a) => a.ou === "POST-fiche_champ");
  dire(
    "UNE FICHE SANS CHAMP REÇOIT LES CHAMPS DE LA PRÉSENTATION, MASQUÉS",
    Array.isArray(pose?.corps) && pose.corps.length === 9 &&
      pose.corps.every((c) => c.affiche === false) &&
      pose.corps[8].champ === "Traits de caractère",
    JSON.stringify(pose?.corps?.map((c) => c.champ)),
  );
  await q.close();
}

{
  //  « Reprendre ma présentation » : les vides se remplissent, le reste
  //  ne bouge pas.
  const html = '<html><body><div class="postbody">' + publier({
    ...ficheVide(),
    nom: "Eliott",
    tw: "noyade",
    identite: { surnom: "Jak", naissance: "30 ans" },
    joueur: { "j-avatar": "Paul Mescal" },
    histoire: {
      mode: "chronologie",
      moments: [{ date: "Été 2019", texte: "La crue.", image: "", credit: "" }],
    },
  }) + "</div></body></html>";
  const { q, appels } = await monter({ fiche: FICHE, maPresentation: { sujet: 9777, html } });
  await q.click('[data-wm-carnet-onglet="mes-liens"]');
  await q.waitForTimeout(400);
  await q.click("[data-wm-presentation-reprendre]");
  await q.waitForTimeout(800);
  const champs = appels.find((a) => a.ou === "POST-fiche_champ");
  const forme = appels.find((a) => a.ou === "POST-fiche_forme" && "tw" in (a.corps ?? {}));
  const dit = await q.evaluate(() =>
    document.querySelector("[data-wm-presentation-dit]")?.textContent
  );
  dire(
    "REPRENDRE MA PRÉSENTATION REMPLIT CE QUI EST VIDE, ET RIEN D'AUTRE",
    appels.some((a) => a.ou === "lire-la-presentation") &&
      champs?.corps?.some((c) => c.champ === "Surnom" && c.valeur === "Jak" && c.affiche) &&
      !champs?.corps?.some((c) => c.champ === "Âge") &&
      !appels.some((a) => a.ou === "PATCH-fiche_champ" && a.corps?.valeur === "30 ans") &&
      forme?.corps?.tw === "noyade" && forme?.corps?.faceclaim === "Paul Mescal" &&
      !appels.some((a) => a.ou === "POST-fiche_moment") && /repris/.test(dit ?? ""),
    JSON.stringify({ champs: champs?.corps, forme: forme?.corps, dit }),
  );
  await q.close();
}

{
  //  « j'aimerai bien proposer un nouveau format, celui de pouvoir
  //  tenir un journal ».
  const { q, appels } = await monter({ fiche: FICHE });
  await q.click('[data-wm-carnet-onglet="mes-liens"]');
  await q.waitForTimeout(400);
  await q.click("[data-wm-journal-ajouter]");
  await q.waitForTimeout(300);
  await q.fill('[data-wm-journal-texte="page-neuve"]', "Il a plu toute la nuit.");
  await q.waitForTimeout(2400);
  dire(
    "UNE PAGE DE JOURNAL SE POSE EN HAUT ET S'ÉCRIT SUR PLACE",
    appels.some((a) => a.ou === "POST-fiche_journal") &&
      appels.some((a) =>
        a.ou === "PATCH-fiche_journal" && a.corps?.texte === "Il a plu toute la nuit."
      ),
    JSON.stringify(appels.filter((a) => a.ou.includes("fiche_journal"))),
  );

  //  L'IMAGE D'UNE PAGE, AU-DESSUS, À GAUCHE OU À DROITE (0175) : le
  //  choix n'apparaît qu'avec une image.
  const page = "[data-wm-journal-pages] > li:first-child";
  const sans = await q.evaluate(
    (s) => document.querySelector(`${s} .wm-histoire__moment-cote`)?.hidden,
    page,
  );
  await q.fill(`${page} .wm-histoire__moment-ligne-image input`, "https://img.test/pluie.png");
  await q.dispatchEvent(`${page} .wm-histoire__moment-ligne-image input`, "change");
  await q.waitForTimeout(150);
  await q.click(`${page} [data-wm-page-cote="gauche"]`);
  await q.waitForTimeout(300);
  const cote = appels.findLast((a) => a.ou === "PATCH-fiche_journal" && a.corps?.image_cote);
  dire(
    "L'IMAGE D'UNE PAGE DU JOURNAL SE MET AU-DESSUS, À GAUCHE OU À DROITE",
    sans === true && cote?.corps?.image_cote === "gauche",
    JSON.stringify({ sans, cote: cote?.corps }),
  );

  //  DES IMAGES AU-DESSUS DE L'HISTOIRE ET DU JOURNAL (0175), comme la
  //  chronologie : autant de cases que la disposition en prend.
  const cases = (partie) =>
    q.evaluate(
      (p) =>
        [...document.querySelectorAll(`[data-wm-forme-champ^="${p}_image"]`)].filter((e) =>
          !e.hidden
        ).length,
      partie,
    );
  const avantH = await cases("histoire");
  await q.click('[data-wm-forme-choix="histoire_disposition"][data-wm-forme-valeur="carre"]');
  await q.click('[data-wm-forme-choix="journal_disposition"][data-wm-forme-valeur="gifs"]');
  await q.waitForTimeout(300);
  const apresH = await cases("histoire");
  const apresJ = await cases("journal");
  const ecrits = appels.filter((a) => a.ou === "POST-fiche_forme").map((a) => a.corps);
  dire(
    "L'HISTOIRE ET LE JOURNAL ONT LEURS IMAGES : UN BANDEAU, DEUX GIFS, TROIS VIGNETTES",
    avantH === 1 && apresH === 3 && apresJ === 2 &&
      ecrits.some((c) => c.histoire_disposition === "carre") &&
      ecrits.some((c) => c.journal_disposition === "gifs"),
    JSON.stringify({ avantH, apresH, apresJ }),
  );
  await q.close();
}

{
  //  ── « MON ARBRE » (0209) ──────────────────────────────────────────
  //
  //  « Ce serait cool de rajouter la possibilité de faire un arbre
  //  généalogique dans la fiche de liens » — 30 décembre. Un troisième
  //  sous-onglet, posé par le script : le carnet le gagne sans être
  //  recollé. Une proposition d'un autre arbre ne s'écrit qu'à
  //  « Enregistrer ».
  const { q, appels } = await monter({
    monArbre: {
      montre: true,
      personnes: [{
        nom: "Henri Dalziel",
        generation: -1,
        etiquette: "père",
        cote: "Côté père",
        image: "",
        cible: null,
        parti: false,
      }],
    },
    propositionsDArbre: [
      { forumUserId: 92, pseudo: "Nolan Price", avatar: "", etiquette: "fils", generation: 1 },
    ],
  });
  await q.click('[data-wm-carnet-onglet="mes-liens"]');
  await q.click('[data-wm-sous="arbre"]');
  await q.waitForSelector("[data-wm-arbre-liste] [data-wm-arbre-ligne]", { timeout: 3000 })
    .catch(() => {});
  const avant = await q.evaluate(() => ({
    onglets: [...document.querySelectorAll("[data-wm-sous]")].map((o) => o.textContent),
    ouvert: !document.querySelector('[data-wm-sous-page="arbre"]')?.hidden,
    lignes: document.querySelectorAll("[data-wm-arbre-ligne]").length,
    place: document.querySelector("[data-wm-arbre-place]")?.value,
    proposition: document.querySelector("[data-wm-arbre-propositions]")?.textContent ?? "",
    apercu: [...document.querySelectorAll("[data-wm-arbre-apercu] .wm-arbre__nom")].map((n) =>
      n.textContent
    ),
  }));
  dire(
    "« MON ARBRE » EST LE TROISIÈME SOUS-ONGLET, chargé, avec son aperçu et la proposition d'un autre arbre",
    JSON.stringify(avant.onglets) === '["La fiche","Gestion des liens","Mon arbre"]' &&
      avant.ouvert &&
      avant.lignes === 1 && avant.place === "père" &&
      avant.proposition.includes("Nolan Price t'a mis·e dans son arbre comme « fils »") &&
      avant.apercu.includes("Henri Dalziel"),
    JSON.stringify(avant),
  );
  //  ACCEPTER LA PROPOSITION n'envoie rien : elle entre dans la liste.
  await q.click("[data-wm-arbre-accepter]");
  const accepte = await q.evaluate(() => ({
    lignes: document.querySelectorAll("[data-wm-arbre-ligne]").length,
    libre: document.querySelectorAll("[data-wm-arbre-libre]")[1]?.value,
  }));
  //  UNE LIGNE VIDE BLOQUE L'ENVOI, et dit laquelle.
  await q.click("[data-wm-arbre-ajouter]");
  await q.click("[data-wm-arbre-enregistrer]");
  const bloque = await q.evaluate(() =>
    document.querySelector("[data-wm-arbre-dit]")?.textContent ?? ""
  );
  await q.fill('[data-wm-arbre-ligne="2"] [data-wm-arbre-nom]', "Xaden Dalziel");
  await q.selectOption('[data-wm-arbre-ligne="2"] [data-wm-arbre-place]', "frère");
  await q.fill('[data-wm-arbre-ligne="2"] [data-wm-arbre-cote]', "Fratrie");
  await q.click("[data-wm-arbre-enregistrer]");
  await q.waitForTimeout(300);
  const envoi = appels.filter((a) => a.ou === "ecrire_mon_arbre");
  const dit = await q.evaluate(() =>
    document.querySelector("[data-wm-arbre-dit]")?.textContent ?? ""
  );
  dire(
    "UNE PROPOSITION ACCEPTÉE ENTRE DANS LA LISTE, une ligne vide bloque l'envoi, et l'arbre part entier",
    accepte.lignes === 2 && accepte.libre === "parent" &&
      bloque.startsWith("Ligne 3 : Il manque son nom") &&
      envoi.length === 1 && envoi[0].corps.forumUserId > 0 && envoi[0].corps.montre === true &&
      JSON.stringify(
          envoi[0].corps.personnes.map((p) => [p.nom, p.generation, p.etiquette, p.cible]),
        ) ===
        '[["Henri Dalziel",-1,"père",null],["Nolan Price",-1,"parent",92],["Xaden Dalziel",0,"frère",null]]' &&
      dit.includes("enregistré"),
    JSON.stringify({ accepte, bloque, envoi, dit }),
  );
  await q.close();
}

{
  //  « on a rarement le numéro du membre […] Propose plutôt une
  //  recherche intuitive. » ET L'AJOUT EST COMPLET (0174) : « ajouter un
  //  lien : y'a que ça ? faut pouvoir ajouter le sous titre et la
  //  description » — dans « Gestion des liens ».
  const { q, appels } = await monter({ lesLiens: [] });
  await q.click('[data-wm-carnet-onglet="mes-liens"]');
  await q.waitForTimeout(300);
  const avant = await q.evaluate(() => ({
    fiche: !document.querySelector('[data-wm-sous-page="fiche"]')?.hidden,
    gestion: !document.querySelector('[data-wm-sous-page="gestion"]')?.hidden,
  }));
  await q.click('[data-wm-sous="gestion"]');
  await q.waitForTimeout(150);
  const apres = await q.evaluate(() => ({
    fiche: !document.querySelector('[data-wm-sous-page="fiche"]')?.hidden,
    gestion: !document.querySelector('[data-wm-sous-page="gestion"]')?.hidden,
    choisi: document.querySelector('[data-wm-sous="gestion"]')?.getAttribute("aria-selected"),
    retenu: localStorage.getItem("wm-fiche-sous-onglet"),
  }));
  dire(
    "DEUX SOUS-ONGLETS : « LA FICHE » D'ABORD, « GESTION DES LIENS » À UN CLIC, ET C'EST RETENU",
    avant.fiche && !avant.gestion && !apres.fiche && apres.gestion &&
      apres.choisi === "true" && apres.retenu === "gestion",
    JSON.stringify({ avant, apres }),
  );

  //  UNE CATÉGORIE D'ABORD, pour la choisir dans l'ajout.
  await q.fill("[data-wm-liens-categorie-neuve]", "Les rivaux");
  await q.click("[data-wm-liens-categorie-ajouter]");
  await q.waitForTimeout(250);
  const rangee = appels.find((a) =>
    a.ou === "POST-fiche_forme" && Array.isArray(a.corps?.liens_categories)
  );
  dire(
    "UNE CATÉGORIE S'AJOUTE, ET SON RANG PART DANS LA FICHE",
    rangee?.corps?.liens_categories?.join() === "Les rivaux",
    JSON.stringify(rangee?.corps),
  );

  //  UNE SECONDE, QU'ON AVANCE, PUIS QU'ON RETIRE EN DEUX CLICS.
  await q.fill("[data-wm-liens-categorie-neuve]", "La famille");
  await q.press("[data-wm-liens-categorie-neuve]", "Enter");
  await q.waitForTimeout(200);
  await q.click('[data-wm-liens-categorie-rangee="La famille"] [aria-label^="Avancer"]');
  await q.waitForTimeout(200);
  const avancee = appels.findLast((a) => Array.isArray(a.corps?.liens_categories));
  await q.click('[data-wm-liens-categorie-retirer="La famille"]');
  await q.waitForTimeout(100);
  const demande = await q.evaluate(() =>
    document.querySelector('[data-wm-liens-categorie-retirer="La famille"]')?.textContent ?? ""
  );
  const avantRetrait = appels.filter((a) => Array.isArray(a.corps?.liens_categories)).length;
  await q.click('[data-wm-liens-categorie-retirer="La famille"]');
  await q.waitForTimeout(250);
  const retiree = appels.findLast((a) => Array.isArray(a.corps?.liens_categories));
  dire(
    "LES CATÉGORIES SE RANGENT, ET SE RETIRENT EN DEUX CLICS",
    avancee?.corps?.liens_categories?.join() === "La famille,Les rivaux" &&
      /Retirer \?/.test(demande) &&
      appels.filter((a) => Array.isArray(a.corps?.liens_categories)).length ===
        avantRetrait + 1 &&
      retiree?.corps?.liens_categories?.join() === "Les rivaux",
    JSON.stringify({ avancee: avancee?.corps, demande, retiree: retiree?.corps }),
  );

  await q.fill("[data-wm-liens-cherche]", "no");
  await q.waitForTimeout(700);
  const trouves = await q.evaluate(() =>
    document.querySelectorAll("[data-wm-liens-trouve]").length
  );
  await q.click('[data-wm-liens-trouve="91"]');
  const apresLeChoix = await q.evaluate(() => ({
    apercu: document.querySelector("[data-wm-liens-neuf-apercu] img")?.getAttribute("src"),
    bouton: document.querySelector("[data-wm-liens-ajouter]")?.textContent,
    aPart: !!document.querySelector("[data-wm-liens-ajouter]")?.closest(
      ".wm-liens__ajout-pied",
    ),
  }));
  dire(
    "« SON AVATAR » SE VOIT DÈS LE CHOIX, ET LE BOUTON À PART NOMME QUI IL AJOUTE",
    apresLeChoix.apercu === "https://exemple.test/noor.png" &&
      apresLeChoix.bouton === "Ajouter Noor Halim à mes liens" && apresLeChoix.aPart,
    JSON.stringify(apresLeChoix),
  );
  await q.fill("[data-wm-liens-neuf-court]", "rival de pêche");
  await q.fill("[data-wm-liens-neuf-long]", "Ils se disputent le même ponton.");
  await q.selectOption("[data-wm-liens-neuf-categorie]", "Les rivaux");
  const creditCache = await q.evaluate(() =>
    document.querySelector("[data-wm-liens-neuf-credit]")?.closest("label")?.hidden
  );
  await q.click('[data-wm-liens-neuf-source="autre"]');
  await q.fill("[data-wm-liens-neuf-image]", "https://img.test/noor-autre.png");
  await q.fill("[data-wm-liens-neuf-credit]", "par Oshiruko");
  await q.click("[data-wm-liens-ajouter]");
  await q.waitForTimeout(300);
  const pose = appels.find((a) => a.ou === "POST-lien");
  dire(
    "ON TROUVE QUELQU'UN PAR SON PSEUDO, ET SON NUMÉRO SE REMPLIT SEUL",
    trouves === 2 && pose?.corps?.cible_forum_id === 91 &&
      pose?.corps?.cible_pseudo === "Noor Halim",
    JSON.stringify({ trouves, pose: pose?.corps }),
  );
  dire(
    "L'AJOUT PREND LE SOUS-TITRE, LA DESCRIPTION, LA CATÉGORIE, UNE AUTRE IMAGE ET SON CRÉDIT",
    pose?.corps?.court === "rival de pêche" &&
      pose?.corps?.long === "Ils se disputent le même ponton." &&
      pose?.corps?.categorie === "Les rivaux" &&
      pose?.corps?.image === "https://img.test/noor-autre.png" &&
      pose?.corps?.credit === "par Oshiruko" && creditCache === true &&
      pose?.corps?.image_forme === undefined,
    JSON.stringify({ creditCache, pose: pose?.corps }),
  );

  //  LA FORME DES IMAGES EST COMMUNE, ET SE RÈGLE DANS « L'AFFICHAGE DE
  //  MES LIENS », en bas de « Gestion des liens » (0177).
  await q.click('[data-wm-forme-choix="liens_image_forme"][data-wm-forme-valeur="rond"]');
  await q.waitForTimeout(300);
  const forme = appels.findLast((a) => a.ou === "POST-fiche_forme");
  dire(
    "LA FORME DES IMAGES SE CHOISIT UNE FOIS, POUR TOUS LES LIENS, DANS « GESTION DES LIENS »",
    forme?.corps?.liens_image_forme === "rond" &&
      (await q.locator("[data-wm-liens-forme]").count()) === 0,
    JSON.stringify(forme?.corps),
  );
  await q.close();
}

// ── 4 bis · L'allure de la fiche, et son aperçu (0158) ──────────────
//
//  « j'aimerai aussi que la personne puisse avoir un aperçu concret et
//  rapide, en temps réel, des choix qu'elle fait » — 24 décembre.
console.log("\n── l'allure de la fiche, et son aperçu ──");
{
  const { q, appels } = await monter({
    fiche: FICHE,
    lesRp: [
      { sujet_id: 1028, titre: "La brume ne lève pas", etat: "en-cours" },
      { sujet_id: 990, titre: "Ce que la marée a laissé", etat: "en-cours" },
    ],
    lesMomentsLies: [{ moment_id: "11111111-0000-0000-0000-000000000002", sujet_id: 1028 }],
  });
  await q.click('[data-wm-carnet-onglet="mes-liens"]');
  await q.waitForTimeout(600);
  const depart = await q.evaluate(() => ({
    fiche: document.querySelector("[data-wm-forme-fiche] .wm-fdl")?.className ?? "",
    vivante: document.querySelector("[data-wm-forme-fiche] .wm-fdl--vivante") !== null,
    presse: [...document.querySelectorAll('[data-wm-forme-choix][aria-pressed="true"]')]
      .map((b) => `${b.dataset.wmFormeChoix}=${b.dataset.wmFormeValeur}`),
    ongletIdentite: document.querySelector(
      '[data-wm-forme-choix="onglet"][data-wm-forme-valeur="identite"]',
    )?.hidden,
    gifs: document.querySelector('[data-wm-forme-zone-champ="gif_un"]')?.hidden,
    autreAvatar: document.querySelector('[data-wm-forme-zone-champ="portrait"]')?.hidden,
    avatarMien: document.querySelector('[data-wm-forme-avatar="mien"]')?.getAttribute(
      "aria-pressed",
    ),
  }));
  dire(
    "l'aperçu est la fiche que la base rend, et ses onglets s'allument",
    depart.fiche.includes("wm-fdl--identite-onglets") && depart.vivante,
    JSON.stringify(depart),
  );
  dire(
    "les choix enregistrés sont pressés : les défauts du 24 décembre",
    depart.presse.includes("mise_en_page=identite-onglets") &&
      depart.presse.includes("bandeau=avatar"),
    JSON.stringify(depart.presse),
  );
  dire(
    "ce qui n'a pas de sens est caché : l'onglet Identité, les champs des gifs",
    depart.ongletIdentite === true && depart.gifs === true &&
      //  L'AVATAR (0167) : « Le mien » par défaut, et le champ de l'autre
      //  n'apparaît qu'en choisissant « Un autre ».
      depart.autreAvatar === true && depart.avatarMien === "true",
    JSON.stringify(depart),
  );

  //  ── SURVOLER ESSAIE, SANS RIEN ÉCRIRE ─────────────────────────
  const ecritsAvant = appels.filter((a) => a.ou === "POST-fiche_forme").length;
  await q.hover('[data-wm-forme-choix="mise_en_page"][data-wm-forme-valeur="suite"]');
  await q.waitForTimeout(400);
  const essai = await q.evaluate(() => ({
    fiche: document.querySelector("[data-wm-forme-fiche] .wm-fdl")?.className ?? "",
    etat: document.querySelector("[data-wm-forme-apercu]")?.dataset.wmFormeEtat,
    dit: document.querySelector("[data-wm-forme-etiquette]")?.textContent ?? "",
  }));
  dire(
    "le survol essaie : l'aperçu change, en pointillés, et le dit",
    essai.fiche.includes("wm-fdl--suite") && essai.etat === "essai" &&
      /Essai/.test(essai.dit) &&
      appels.some((a) => a.ou === "fiche-apercu" && a.essai.mise_en_page === "suite"),
    JSON.stringify(essai),
  );
  dire(
    "et rien n'est écrit",
    appels.filter((a) => a.ou === "POST-fiche_forme").length === ecritsAvant,
  );
  await q.mouse.move(5, 5);
  await q.waitForTimeout(400);
  const revenu = await q.evaluate(() =>
    document.querySelector("[data-wm-forme-fiche] .wm-fdl")?.className ?? ""
  );
  dire(
    "la souris partie, l'aperçu revient à la fiche gardée",
    revenu.includes("identite-onglets"),
  );

  //  ── CLIQUER GARDE, ET LA ZONE CHANGÉE S'ENTOURE ───────────────
  await q.click('[data-wm-forme-choix="mise_en_page"][data-wm-forme-valeur="onglets"]');
  await q.waitForTimeout(400);
  const garde = await q.evaluate(() => ({
    fiche: document.querySelector("[data-wm-forme-fiche] .wm-fdl")?.className ?? "",
    etat: document.querySelector("[data-wm-forme-apercu]")?.dataset.wmFormeEtat,
    dit: document.querySelector("[data-wm-forme-etiquette]")?.textContent ?? "",
    identite: document.querySelector(
      '[data-wm-forme-choix="onglet"][data-wm-forme-valeur="identite"]',
    )?.hidden,
  }));
  const ecrit = appels.filter((a) => a.ou === "POST-fiche_forme").at(-1);
  dire(
    "le clic écrit la forme, sur la ligne du joueur",
    ecrit?.corps?.mise_en_page === "onglets" && ecrit.ou_quoi.includes("on_conflict=joueur_id"),
    JSON.stringify(ecrit),
  );
  dire(
    "l'aperçu se repeint et la zone changée est entourée, avec la phrase",
    garde.fiche.includes("wm-fdl--onglets") && garde.etat === "change" &&
      garde.dit === "Mise en page : trois onglets",
    JSON.stringify(garde),
  );
  dire("en trois onglets, l'onglet Identité devient un choix", garde.identite === false);
  await q.waitForTimeout(1400);
  dire(
    "et l'entourage s'efface tout seul",
    (await q.evaluate(() =>
      document.querySelector("[data-wm-forme-apercu]")?.dataset.wmFormeEtat
    )) === "garde",
  );

  //  ── L'AVATAR, LE MIEN OU UN AUTRE (0167) ─────────────────────
  await q.click('[data-wm-forme-avatar="autre"]');
  await q.waitForTimeout(150);
  const autre = await q.evaluate(() => ({
    champ: !document.querySelector('[data-wm-forme-zone-champ="portrait"]').hidden,
    presse: document.querySelector('[data-wm-forme-avatar="autre"]').getAttribute(
      "aria-pressed",
    ),
  }));
  await q.click('[data-wm-forme-avatar="mien"]');
  await q.waitForTimeout(150);
  dire(
    "« Un autre » ouvre le champ de l'avatar sans rien écrire, « Le mien » le referme",
    autre.champ && autre.presse === "true" &&
      (await q.evaluate(() =>
        document.querySelector('[data-wm-forme-zone-champ="portrait"]').hidden
      )) &&
      !appels.some((a) => a.ou === "POST-fiche_forme" && "portrait" in (a.corps ?? {})),
    JSON.stringify(autre),
  );

  //  ── UN BANDEAU QUI DEMANDE DES IMAGES ─────────────────────────
  await q.click('[data-wm-forme-choix="bandeau"][data-wm-forme-valeur="gifs"]');
  await q.waitForTimeout(300);
  dire(
    "les deux gifs font paraître leurs deux champs",
    await q.evaluate(() =>
      !document.querySelector('[data-wm-forme-zone-champ="gif_un"]').hidden &&
      !document.querySelector('[data-wm-forme-zone-champ="gif_deux"]').hidden &&
      document.querySelector('[data-wm-forme-zone-champ="icone"]').hidden &&
      document.querySelector('[data-wm-forme-zone-champ="portrait"]').hidden
    ),
  );
  //  UN GIF SEUL (0163) : un seul champ, nommé « Ton gif », et le côté.
  await q.click('[data-wm-forme-choix="bandeau"][data-wm-forme-valeur="gif"]');
  await q.waitForTimeout(300);
  dire(
    "un gif seul montre un champ, le côté, et dit « Ton gif »",
    await q.evaluate(() =>
      !document.querySelector('[data-wm-forme-zone-champ="gif_un"]').hidden &&
      document.querySelector('[data-wm-forme-zone-champ="gif_deux"]').hidden &&
      !document.querySelector("[data-wm-forme-rangee-cote]").hidden &&
      document.querySelector("[data-wm-forme-nom-gif-un]").textContent === "Ton gif"
    ),
  );
  //  LE FOND (0163) : la teinte unie cache l'image de fond et le flou.
  await q.click('[data-wm-forme-fond3="teinte"]');
  await q.waitForTimeout(300);
  const sansImage = await q.evaluate(() =>
    [...document.querySelectorAll("[data-wm-forme-si-image]")].every((z) => z.hidden)
  );
  await q.click('[data-wm-forme-fond3="nette"]');
  await q.waitForTimeout(300);
  dire(
    "la teinte unie cache l'image de fond et le flou, l'image les rend",
    sansImage &&
      (await q.evaluate(() =>
        [...document.querySelectorAll("[data-wm-forme-si-image]")].every((z) => !z.hidden)
      )) &&
      appels.some((a) => a.ou === "POST-fiche_forme" && a.corps?.fond === "teinte") &&
      //  « Image nette » écrit les deux colonnes d'un coup (0167).
      appels.some((a) =>
        a.ou === "POST-fiche_forme" && a.corps?.fond === "image" && a.corps?.fond_flou === false
      ),
  );
  await q.click('[data-wm-forme-choix="bandeau"][data-wm-forme-valeur="gifs"]');
  await q.waitForTimeout(300);
  await q.fill('[data-wm-forme-champ="gif_un"]', "javascript:alert(1)");
  await q.locator('[data-wm-forme-champ="gif_un"]').blur();
  await q.waitForTimeout(300);
  dire(
    "une adresse qui n'est pas https n'est pas gardée, et c'est dit",
    !appels.some((a) => a.ou === "POST-fiche_forme" && "gif_un" in (a.corps ?? {})) &&
      /https/.test(
        await q.evaluate(() => document.querySelector("[data-wm-forme-etiquette]").textContent),
      ),
  );
  await q.fill('[data-wm-forme-champ="gif_un"]', "https://i.servimg.com/u/gauche.gif");
  await q.locator('[data-wm-forme-champ="gif_un"]').blur();
  await q.waitForTimeout(300);
  dire(
    "une vraie adresse est gardée",
    appels.some((a) =>
      a.ou === "POST-fiche_forme" && a.corps?.gif_un === "https://i.servimg.com/u/gauche.gif"
    ),
  );

  //  ── L'APPAREIL ─────────────────────────────────────────────────
  await q.click('[data-wm-forme-appareil="telephone"]');
  const largeur = await q.evaluate(() =>
    Math.round(document.querySelector("[data-wm-forme-fiche]").getBoundingClientRect().width)
  );
  dire("« Téléphone » montre la fiche à 380 de large", largeur <= 380, String(largeur));

  //  ── L'APERÇU ACCOMPAGNE TOUT L'ONGLET ───────────────────────────
  //
  //  « on doit pouvoir voir tout ce qu'on actualise, qu'on remplit,
  //  corrige, là on dirait que y'a le premier bloc et le reste »
  //  (25 décembre). Descendu jusqu'à la chronologie, l'aperçu est
  //  toujours à l'écran.
  await q.click('[data-wm-forme-appareil="ordinateur"]');
  await q.evaluate(() =>
    document.querySelector("[data-wm-histoire-lies]")?.scrollIntoView({ block: "center" })
  );
  await q.waitForTimeout(200);
  const colle = await q.evaluate(() => {
    const v = document.querySelector("[data-wm-forme-vue]").getBoundingClientRect();
    const b = document.querySelector('[data-wm-partie="haut"]').getBoundingClientRect();
    return { haut: Math.round(v.top), bas: Math.round(v.bottom), blocFini: b.bottom < 0 };
  });
  dire(
    "l'aperçu reste à l'écran quand on écrit plus bas dans l'onglet",
    colle.blocFini && colle.haut >= 0 && colle.haut < 200,
    JSON.stringify(colle),
  );

  //  UNE ÉCRITURE AILLEURS (la description) REPEINT L'APERÇU, une fois la
  //  base d'accord, et la zone s'entoure.
  const apercusAvant = appels.filter((a) => a.ou === "fiche-apercu").length;
  const description = q.locator("[data-wm-histoire-texte]").first();
  await q.evaluate(() => {
    delete document.querySelector("[data-wm-forme-apercu]").dataset.wmFormeDernier;
  });
  await description.fill("Il a grandi au bord du lac.");
  //  LA DESCRIPTION S'ÉCRIT DEUX SECONDES APRÈS LA DERNIÈRE TOUCHE.
  await q.waitForTimeout(2800);
  const apres = await q.evaluate(() => ({
    dernier: document.querySelector("[data-wm-forme-apercu]")?.dataset.wmFormeDernier ?? "",
  }));
  dire(
    "corriger la description repeint l'aperçu, et le dit",
    appels.filter((a) => a.ou === "fiche-apercu").length > apercusAvant &&
      apres.dernier === "Fiche mise à jour",
    JSON.stringify({ apres, avant: apercusAvant }),
  );

  //  ── LES RP D'UN MOMENT ─────────────────────────────────────────
  const lies = await q.evaluate(() => {
    const z = document.querySelector(
      '[data-wm-histoire-lies="11111111-0000-0000-0000-000000000002"]',
    );
    return {
      puces: [...(z?.querySelectorAll(".wm-histoire__lie") ?? [])].map((p) =>
        p.firstChild?.textContent
      ),
      choix: [...(z?.querySelectorAll("option") ?? [])].map((o) => o.value),
    };
  });
  dire(
    "un moment montre ses RP, et ne propose que les autres",
    lies.puces.join("|") === "La brume ne lève pas" && lies.choix.join("|") === "|990",
    JSON.stringify(lies),
  );
  await q.selectOption('[data-wm-histoire-lier="11111111-0000-0000-0000-000000000002"]', "990");
  await q.waitForTimeout(300);
  const ajoute = appels.find((a) => a.ou === "POST-fiche_moment_rp");
  dire(
    "relier un second RP l'écrit, et le moment en porte deux",
    ajoute?.corps?.sujet_id === 990 &&
      (await q.evaluate(() =>
          document.querySelectorAll(
            '[data-wm-histoire-lies="11111111-0000-0000-0000-000000000002"] .wm-histoire__lie',
          ).length
        )) === 2,
    JSON.stringify(ajoute),
  );
  await q.click(
    '[data-wm-histoire-lies="11111111-0000-0000-0000-000000000002"] .wm-histoire__lie-oter',
  );
  await q.waitForTimeout(300);
  dire(
    "détacher un RP le retire en base",
    appels.some((a) =>
      a.ou === "DELETE-fiche_moment_rp" && a.ou_quoi.includes("sujet_id=eq.1028")
    ),
  );
  await q.close();
}

// ── 5 · Mes liens ───────────────────────────────────────────────────

const LIENS = [
  {
    cible_forum_id: 77,
    cible_pseudo: "Murphy",
    court: "sœur adoptive",
    long: "Elles ont grandi sous le même toit.",
    image: "",
    ordre: 0,
  },
  {
    cible_forum_id: 88,
    cible_pseudo: "Salomé",
    court: "celle qui sait",
    long: "",
    image: "",
    ordre: 1,
  },
];

const PAS_PUBLIEE = {
  texte: "[center][b]Eliott Vanner[/b][/center]",
  empreinte: "aaa",
  sujetId: null,
  messageId: null,
  publieLe: null,
  aChange: false,
};

const PUBLIEE_ET_CHANGEE = {
  texte: "[center][b]Eliott Vanner[/b][/center]",
  empreinte: "bbb",
  sujetId: 1500,
  messageId: 9001,
  publieLe: "2026-09-24T10:00:00Z",
  aChange: true,
};

{
  //  LE BANDEAU DIT L'ÉTAT RÉEL, et le bouton change de mot avec lui :
  //  « Publier » n'est pas « Mettre à jour », et proposer de publier
  //  une fiche déjà publiée ferait un second sujet.
  const { q } = await monter({ lesLiens: LIENS, etatDeLaFiche: PAS_PUBLIEE });
  await q.click('[data-wm-carnet-onglet="mes-liens"]');
  await q.waitForTimeout(300);
  const avant = await q.evaluate(() => ({
    etat: document.querySelector("[data-wm-liens-etat]")?.textContent?.trim(),
    bouton: document.querySelector("[data-wm-liens-publier]")?.textContent?.trim(),
    voir: document.querySelector("[data-wm-liens-voir]")?.hidden,
    cartes: document.querySelectorAll(".wm-liens__carte").length,
    compte: document.querySelector("[data-wm-liens-compte]")?.textContent?.trim(),
  }));
  dire(
    "UNE FICHE JAMAIS PUBLIÉE PROPOSE DE LA PUBLIER, ET NE MONTRE PAS DE SUJET",
    /pas encore publiée/.test(avant.etat ?? "") && avant.bouton === "Publier ma fiche" &&
      avant.voir === true && avant.cartes === 2 && avant.compte === "2 liens",
    JSON.stringify(avant),
  );
  await q.close();
}

{
  const { q } = await monter({ lesLiens: LIENS, etatDeLaFiche: PUBLIEE_ET_CHANGEE });
  await q.click('[data-wm-carnet-onglet="mes-liens"]');
  await q.waitForTimeout(300);
  const vu = await q.evaluate(() => ({
    etat: document.querySelector("[data-wm-liens-etat]")?.textContent?.trim(),
    bouton: document.querySelector("[data-wm-liens-publier]")?.textContent?.trim(),
    lien: document.querySelector("[data-wm-liens-voir]")?.getAttribute("href"),
  }));
  dire(
    "UNE FICHE MODIFIÉE DEPUIS LE DIT, ET PROPOSE LA MISE À JOUR",
    /a changé depuis/.test(vu.etat ?? "") && vu.bouton === "Mettre à jour ma fiche" &&
      vu.lien === "/t1500-",
    JSON.stringify(vu),
  );
  await q.close();
}

{
  //  « J'ai supprimé ma fiche de lien […] ça ne détecte pas le fait que
  //  je n'ai plus de sujet a mettre a jour » — 31 décembre.
  const { q } = await monter({
    lesLiens: LIENS,
    etatDeLaFiche: PUBLIEE_ET_CHANGEE,
    titreMuet: true,
  });
  await q.evaluate(() => {
    globalThis.ouvertures = [];
    globalThis.open = (a) => {
      globalThis.ouvertures.push(a);
      return null;
    };
  });
  await q.click('[data-wm-carnet-onglet="mes-liens"]');
  await q.waitForTimeout(500);
  const vu = await q.evaluate(() => ({
    etat: document.querySelector("[data-wm-liens-etat]")?.textContent?.trim(),
    bouton: document.querySelector("[data-wm-liens-publier]")?.textContent?.trim(),
    voir: document.querySelector("[data-wm-liens-voir]")?.hidden,
  }));
  //  « je ne peux pas reposter ma fiche de lien » (Ekko, 1er janvier) :
  //  l'onglet s'ouvrait après deux allers-retours, et le navigateur le
  //  bloquait. Il s'ouvre maintenant PENDANT le clic : compté dès que
  //  `click()` rend la main, sans rien attendre.
  const dansLeClic = await q.evaluate(() => {
    document.querySelector("[data-wm-liens-publier]")?.click();
    return globalThis.ouvertures.length;
  });
  dire(
    "PUBLIER OUVRE L'ONGLET DANS LE CLIC, avant toute réponse du réseau",
    dansLeClic === 1,
    JSON.stringify({ dansLeClic }),
  );
  await q.waitForTimeout(500);
  const ouvertures = await q.evaluate(() => globalThis.ouvertures);
  dire(
    "UNE FICHE SUPPRIMÉE DU FORUM SE REPUBLIE DANS UN NOUVEAU SUJET",
    /n'est plus sur le forum/.test(vu.etat ?? "") && vu.bouton === "Publier ma fiche" &&
      vu.voir === true && ouvertures.length === 1 && /mode=newtopic/.test(ouvertures[0]),
    JSON.stringify({ ...vu, ouvertures }),
  );
  await q.close();
}

{
  //  « quand je clique sur mettre à jour, ça m'emporte dans mon RP »
  //  (Xaden, 1er janvier) : le forum a redonné le numéro de sa fiche
  //  supprimée à son RP. ET L'INVERSE : un 404 passager, quand la liste
  //  montre encore le sujet, ne fait pas poster une deuxième fiche.
  const page = (forum, contenu) =>
    `<html><body><div class="wm-sujet__ariane"><a href="${forum}">ici</a></div>` +
    `<div class="post" id="p15932"><div class="postprofile-name"><a href="/u42">Lui</a></div>` +
    `<div class="content">${contenu}</div></div></body></html>`;
  for (
    const [quoi, reglages, attendu] of [
      ["LE NUMÉRO REDONNÉ À UN RP NE SE PREND PLUS POUR LA FICHE", {
        pageDuSujet: page("/f100-fleuve-paisible", "Un RP."),
      }, "Publier ma fiche"],
      ["une vraie fiche se met toujours à jour", {
        pageDuSujet: page("/f78-repertoires-liens-rp", '<div class="wm-fdl">Moi</div>'),
      }, "Mettre à jour ma fiche"],
      ["UN « INTROUVABLE » PASSAGER NE FAIT PAS POSTER UNE DEUXIÈME FICHE", {
        titreMuet: true,
        fichesListees: [1500],
      }, "Mettre à jour ma fiche"],
    ]
  ) {
    const { q } = await monter({
      lesLiens: LIENS,
      etatDeLaFiche: PUBLIEE_ET_CHANGEE,
      ...reglages,
    });
    await q.click('[data-wm-carnet-onglet="mes-liens"]');
    await q.waitForTimeout(600);
    const bouton = await q.evaluate(() =>
      document.querySelector("[data-wm-liens-publier]")?.textContent?.trim()
    );
    dire(quoi, bouton === attendu, JSON.stringify({ bouton }));
    await q.close();
  }
}

{
  //  LE BOUTON NE POSTE PAS. Il ouvre l'édition du message, la fiche à
  //  jour dedans, et la personne envoie. « Il pourrait poster, il a
  //  les identifiants. Mais la fiche serait signée d'un robot. » Plus
  //  de numéros à taper (23 décembre) : la page du sujet les donne.
  const { q, appels } = await monter({ lesLiens: LIENS, etatDeLaFiche: PUBLIEE_ET_CHANGEE });
  await q.evaluate(() => {
    globalThis.ouvertures = [];
    globalThis.open = (a) => {
      globalThis.ouvertures.push(a);
      return null;
    };
    globalThis.questions = 0;
    globalThis.prompt = () => {
      globalThis.questions += 1;
      return null;
    };
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: (t) => {
          globalThis.colle = t;
          return Promise.resolve();
        },
      },
    });
  });
  await q.click('[data-wm-carnet-onglet="mes-liens"]');
  await q.waitForTimeout(300);
  await q.click("[data-wm-liens-publier]");
  await q.waitForTimeout(400);
  const vu = await q.evaluate(() => ({
    ouvertures: globalThis.ouvertures,
    colle: globalThis.colle,
    questions: globalThis.questions,
  }));
  const dit = appels.find((a) => a.ou === "fiche-est-publiee");
  dire(
    "PUBLIER OUVRE L'ÉDITION DU MESSAGE EXISTANT AVEC LA FICHE, SANS QUESTION, ET NE POSTE RIEN",
    vu.ouvertures?.length === 1 && vu.ouvertures[0] === "/post?p=9001&mode=editpost&wm=fiche" &&
      vu.colle === PUBLIEE_ET_CHANGEE.texte && vu.questions === 0 && dit === undefined,
    JSON.stringify({ ...vu, dit: dit?.corps }),
  );
  await q.close();
}

{
  //  ET LA PREMIÈRE FOIS, C'EST UN NOUVEAU SUJET — pas une réponse,
  //  sinon la fiche se retrouve en morceaux au fil des mises à jour.
  const { q } = await monter({ lesLiens: LIENS, etatDeLaFiche: PAS_PUBLIEE });
  await q.evaluate(() => {
    globalThis.ouvertures = [];
    globalThis.open = (a) => {
      globalThis.ouvertures.push(a);
      return null;
    };
    globalThis.prompt = () => null;
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: () => Promise.resolve() },
    });
  });
  await q.click('[data-wm-carnet-onglet="mes-liens"]');
  await q.waitForTimeout(300);
  const etapes = await q.locator("[data-wm-liens-pas] li").allTextContents();
  dire(
    "PUBLIER S'EXPLIQUE EN TROIS ÉTAPES, chacune avec le nom de son bouton",
    etapes.length === 3 && etapes[1].includes("« Publier ma fiche »") &&
      etapes[2].includes("« Envoyer »"),
    JSON.stringify(etapes),
  );
  if (Deno.args.includes("--photo-publier")) {
    await q.screenshot({ path: "/tmp/publier-clair.png" });
    await q.locator("[data-wm-liens-publier-bas]").scrollIntoViewIfNeeded();
    await q.screenshot({ path: "/tmp/publier-bas.png" });
    await q.setViewportSize({ width: 380, height: 780 });
    await q.locator("[data-wm-liens-bandeau]").screenshot({ path: "/tmp/publier-tel.png" });
    await q.setViewportSize({ width: 1440, height: 900 });
  }
  //  LE BOUTON DU BAS fait la même chose que celui du bandeau.
  await q.click("[data-wm-liens-publier-bas]");
  await q.waitForTimeout(300);
  const ouvertures = await q.evaluate(() => globalThis.ouvertures);
  dire(
    "la première publication ouvre un NOUVEAU SUJET",
    ouvertures?.length === 1 && ouvertures[0] === "/post?f=78&mode=newtopic&wm=fiche",
    JSON.stringify({ ouvertures }),
  );
  await q.close();
}

{
  //  L'ORDRE DE LA LISTE EST CELUI DE LA FICHE, et le changer écrit les
  //  deux rangs échangés — pas la liste entière.
  const { q, appels } = await monter({ lesLiens: LIENS, etatDeLaFiche: PAS_PUBLIEE });
  await q.click('[data-wm-carnet-onglet="mes-liens"]');
  await q.waitForTimeout(300);
  //  LA LIGNE S'OUVRE D'ABORD (0167), puis on la monte — dans
  //  « Gestion des liens » (0174).
  await q.click('[data-wm-sous="gestion"]');
  await q.click(".wm-liens__carte:nth-child(2) .wm-liens__carte-ouvrir");
  await q.waitForTimeout(150);
  await q.click(".wm-liens__carte:nth-child(2) .wm-liens__carte-outils button:first-child");
  await q.waitForTimeout(300);
  const noms = await q.evaluate(() =>
    [...document.querySelectorAll(".wm-liens__carte-nom")].map((e) => e.textContent.trim())
  );
  const ecrits = appels.filter((a) => a.ou === "PATCH-lien");
  dire(
    "MONTER UN LIEN ÉCHANGE DEUX RANGS, ET DEUX SEULEMENT",
    noms[0] === "Salomé" && noms[1] === "Murphy" && ecrits.length === 2 &&
      ecrits.every((e) => typeof e.corps.ordre === "number"),
    JSON.stringify({ noms, ecrits: ecrits.map((e) => [e.ou_quoi, e.corps]) }),
  );
  await q.close();
}

{
  //  L'AVATAR DE LA PERSONNE SE VOIT DANS SA CARTE (0177) — « j'ai rajouté
  //  Erin mais je vois pas son avatar s'afficher ». Sans avatar
  //  enregistré, la carte le dit au lieu de rester vide.
  const { q } = await monter({
    lesLiens: LIENS,
    etatDeLaFiche: PAS_PUBLIEE,
    lesMembres: [{
      forum_user_id: 77,
      pseudo: "Murphy",
      avatar: "https://exemple.test/murphy.png",
    }],
  });
  await q.click('[data-wm-carnet-onglet="mes-liens"]');
  await q.waitForTimeout(400);
  await q.click('[data-wm-sous="gestion"]');
  await q.click('[data-wm-liens-carte="88"] .wm-liens__carte-ouvrir');
  await q.waitForTimeout(200);
  const vu = await q.evaluate(() => ({
    murphy: document.querySelector('[data-wm-liens-carte="77"] .wm-liens__carte-image')
      ?.getAttribute("src"),
    salome: !!document.querySelector('[data-wm-liens-carte="88"] .wm-liens__carte-image'),
    dit: (() => {
      const p = document.querySelector(
        '[data-wm-liens-carte="88"] [data-wm-liens-sans-avatar]',
      );
      return p !== null && !p.hidden ? p.textContent : null;
    })(),
  }));
  dire(
    "L'AVATAR DE LA PERSONNE SE VOIT DANS SA CARTE, ET SON ABSENCE SE DIT",
    vu.murphy === "https://exemple.test/murphy.png" && !vu.salome &&
      /Pas encore d'avatar/.test(vu.dit ?? ""),
    JSON.stringify(vu),
  );
  await q.close();
}

{
  //  UN LIEN SANS NUMÉRO DE MEMBRE NE PART PAS : la clé primaire est
  //  (joueur, cible), et une cible à zéro collerait tous les liens
  //  les uns sur les autres.
  const { q, appels } = await monter({ lesLiens: [], etatDeLaFiche: PAS_PUBLIEE });
  await q.click('[data-wm-carnet-onglet="mes-liens"]');
  await q.waitForTimeout(300);
  await q.click('[data-wm-sous="gestion"]');
  //  LE NUMÉRO À LA MAIN EST DANS « Je ne la trouve pas » (0168).
  await q.click(".wm-liens__a-la-main summary");
  await q.fill("[data-wm-liens-neuf-pseudo]", "Quelqu'un");
  await q.click("[data-wm-liens-ajouter]");
  await q.waitForTimeout(250);
  dire(
    "UN LIEN SANS NUMÉRO DE MEMBRE N'EST PAS ENVOYÉ",
    appels.filter((a) => a.ou === "POST-lien").length === 0,
    JSON.stringify({ envois: appels.filter((a) => a.ou === "POST-lien").length }),
  );
  await q.close();
}

{
  //  « GESTION DES LIENS » (0174) : l'ajout en haut, les catégories,
  //  puis la liste — « on gère que ses propres liens ». Le lien ajouté
  //  paraît dans la liste ; sa catégorie se choisit dans un menu, qui
  //  disparaît quand la fiche range sans catégorie.
  const { q, appels } = await monter({ lesLiens: LIENS, etatDeLaFiche: PAS_PUBLIEE });
  await q.click('[data-wm-carnet-onglet="mes-liens"]');
  await q.waitForTimeout(400);
  await q.click('[data-wm-sous="gestion"]');
  const ferme = await q.evaluate(() => ({
    memePage:
      document.querySelector("[data-wm-liens-cherche]")?.closest("[data-wm-sous-page]") ===
        document.querySelector("[data-wm-liens-cartes]")?.closest("[data-wm-sous-page]"),
    editions: document.querySelectorAll(".wm-liens__carte-edition").length,
    cartesVisibles:
      (document.querySelector("[data-wm-liens-cartes]")?.getClientRects().length ??
        0) > 0,
  }));
  //  LE NUMÉRO À LA MAIN EST DANS « Je ne la trouve pas » (0168).
  await q.click(".wm-liens__a-la-main summary");
  await q.fill("[data-wm-liens-neuf-pseudo]", "Noor");
  await q.fill("[data-wm-liens-neuf-id]", "91");
  await q.click("[data-wm-liens-ajouter]");
  await q.waitForTimeout(300);
  await q.click('[data-wm-liens-carte="91"] .wm-liens__carte-ouvrir');
  await q.waitForTimeout(150);
  const ouvert = await q.evaluate(() => ({
    neuf: document.querySelector('[data-wm-liens-carte="91"]') !== null,
    menu: document.querySelector('[data-wm-liens-carte="91"] [data-wm-liens-categorie]')
      ?.tagName,
    categorie: !document.querySelector('[data-wm-liens-carte="91"] [data-wm-liens-categorie]')
      ?.hidden,
    forme: document.querySelectorAll('[data-wm-liens-carte="91"] [data-wm-liens-forme]').length,
  }));
  dire(
    "AJOUTER ET MODIFIER UN LIEN SE FONT DANS « GESTION DES LIENS », ET LE LIEN NEUF Y PARAÎT",
    ferme.memePage && ferme.editions === 0 && ferme.cartesVisibles && ouvert.neuf &&
      ouvert.menu === "SELECT" && ouvert.categorie === true && ouvert.forme === 0 &&
      appels.some((a) => a.ou === "POST-lien"),
    JSON.stringify({ ferme, ouvert }),
  );
  await q.click('[data-wm-forme-choix="liens_rangement"][data-wm-forme-valeur="bloc"]');
  await q.waitForTimeout(400);
  dire(
    "« Sans catégorie » retire le menu de la catégorie",
    await q.evaluate(() =>
      document.querySelector('[data-wm-liens-carte="91"] [data-wm-liens-categorie]')?.hidden
    ),
    "",
  );
  await q.close();
}

{
  //  MES ONGLETS (0174) : renommer, ranger, placer. Chaque geste écrit la
  //  liste entière et la mise en page qu'elle vaut ; l'arrivée ne
  //  propose que les parties en onglet, sous leur nom.
  const { q, appels } = await monter({ lesLiens: LIENS, etatDeLaFiche: PAS_PUBLIEE });
  await q.click('[data-wm-carnet-onglet="mes-liens"]');
  await q.waitForTimeout(500);
  const depart = await q.evaluate(() => ({
    lignes: [...document.querySelectorAll("[data-wm-onglet-ligne]")].map((l) =>
      l.getAttribute("data-wm-onglet-ligne")
    ),
    arrivee: [...document.querySelectorAll('[data-wm-forme-choix="onglet"]')]
      .filter((b) => !b.hidden).map((b) => b.dataset.wmFormeValeur),
  }));
  await q.fill('[data-wm-onglet-nom="journal"]', "Carnet de route");
  await q.press('[data-wm-onglet-nom="journal"]', "Tab");
  await q.waitForTimeout(300);
  const nomme = appels.findLast((a) => a.ou === "POST-fiche_forme" && a.corps?.onglets);
  await q.click('[data-wm-onglet-ligne="journal"] [data-wm-onglet-focus="journal-1"]');
  await q.waitForTimeout(300);
  const range = appels.findLast((a) => a.ou === "POST-fiche_forme" && a.corps?.onglets);
  await q.click('[data-wm-onglet-ligne="rp"] [data-wm-onglet-place="visible"]');
  await q.waitForTimeout(300);
  const place = appels.findLast((a) => a.ou === "POST-fiche_forme" && a.corps?.onglets);
  const fin = await q.evaluate(() => ({
    arrivee: [...document.querySelectorAll('[data-wm-forme-choix="onglet"]')]
      .filter((b) => !b.hidden).map((b) => b.textContent.trim()),
    raccourcis: [...document.querySelectorAll('[data-wm-forme-choix="mise_en_page"]')]
      .filter((b) => b.getAttribute("aria-pressed") === "true").length,
  }));
  dire(
    "MES ONGLETS : LES QUATRE PARTIES, ET L'ARRIVÉE NE PROPOSE QUE LES ONGLETS",
    depart.lignes.join() === "identite,liens,rp,journal" &&
      depart.arrivee.join() === "liens,rp,journal",
    JSON.stringify(depart),
  );
  dire(
    "RENOMMER, RANGER, METTRE TOUJOURS VISIBLE : LA LISTE ENTIÈRE PART À CHAQUE GESTE",
    nomme?.corps?.onglets?.find((o) => o.partie === "journal")?.nom === "Carnet de route" &&
      range?.corps?.onglets?.map((o) => o.partie).join() === "identite,liens,journal,rp" &&
      place?.corps?.onglets?.find((o) => o.partie === "rp")?.place === "visible" &&
      place?.corps?.mise_en_page === "identite-onglets",
    JSON.stringify({ nomme: nomme?.corps, range: range?.corps, place: place?.corps }),
  );
  dire(
    "L'ARRIVÉE SUIT LES NOMS ET LES PLACES, ET AUCUN RACCOURCI N'EST PRESSÉ À TORT",
    fin.arrivee.join() === "Liens,Carnet de route" && fin.raccourcis === 0,
    JSON.stringify(fin),
  );
  //  LE JOURNAL PEUT SUIVRE L'IDENTITÉ (0177), et lui seul a ce choix.
  const avecIdentite = await q.evaluate(() =>
    [...document.querySelectorAll("[data-wm-onglet-ligne]")].map((l) =>
      l.getAttribute("data-wm-onglet-ligne") + ":" +
      l.querySelectorAll("[data-wm-onglet-place]").length
    )
  );
  await q.click('[data-wm-onglet-ligne="journal"] [data-wm-onglet-place="identite"]');
  await q.waitForTimeout(300);
  const suit = appels.findLast((a) => a.ou === "POST-fiche_forme" && a.corps?.onglets);
  dire(
    "LE JOURNAL SE MET AVEC L'IDENTITÉ OU DANS SON ONGLET, ET LUI SEUL A CE CHOIX",
    avecIdentite.join() === "identite:2,liens:2,journal:3,rp:2" &&
      suit?.corps?.onglets?.find((o) => o.partie === "journal")?.place === "identite",
    JSON.stringify({ avecIdentite, suit: suit?.corps?.onglets }),
  );
  await q.click('[data-wm-onglet-ligne="journal"] [data-wm-onglet-place="onglet"]');
  await q.waitForTimeout(300);

  //  UN RACCOURCI GARDE L'ORDRE ET LES NOMS.
  await q.click('[data-wm-forme-choix="mise_en_page"][data-wm-forme-valeur="onglets"]');
  await q.waitForTimeout(300);
  const tout = appels.findLast((a) => a.ou === "POST-fiche_forme" && a.corps?.onglets);
  dire(
    "UN RACCOURCI CHANGE LES PLACES ET GARDE L'ORDRE ET LES NOMS",
    tout?.corps?.mise_en_page === "onglets" &&
      tout?.corps?.onglets?.every((o) => o.place === "onglet") &&
      tout?.corps?.onglets?.map((o) => o.partie).join() === "identite,liens,journal,rp" &&
      tout?.corps?.onglets?.find((o) => o.partie === "journal")?.nom === "Carnet de route",
    JSON.stringify(tout?.corps),
  );
  await q.close();
}

// ── 6 · Mes boîtes ──────────────────────────────────────────────────

{
  //  L'ÉQUIPE A SIX PLACES, ET CELLE DU POKÉMON EN PENSION EN EST UNE.
  //  « Il occupe la place tant qu'il n'est pas récupéré : c'est plus
  //  clair que de le faire disparaître. »
  const { q } = await monter();
  await q.click('[data-wm-carnet-onglet="mes-boites"]');
  await q.waitForTimeout(200);
  const vu = await q.evaluate(() => ({
    compte: document.querySelector("[data-wm-boites-compte]")?.textContent?.trim(),
    dit: document.querySelector("[data-wm-boites-equipe-dit]")?.textContent?.trim(),
    places: [...document.querySelectorAll(".wm-boites__place")].map((e) => ({
      nom: e.querySelector(".wm-boites__nom")?.textContent?.trim(),
      sous: e.querySelector(".wm-boites__sous")?.textContent?.trim(),
      pension: e.classList.contains("wm-boites__place--pension"),
      mort: e.disabled,
    })),
    cases: document.querySelectorAll(".wm-boites__case").length,
  }));
  dire(
    "L'ÉQUIPE MONTRE SES SIX PLACES, ET CELUI EN PENSION GARDE LA SIENNE",
    vu.compte === "3 / 6" && vu.places.length === 6 &&
      vu.places[1].pension === true && vu.places[1].sous === "En pension" &&
      vu.places[1].mort === true && vu.places[2].nom === "Place libre" &&
      vu.cases === 30 && /en pension/.test(vu.dit ?? ""),
    JSON.stringify(vu),
  );
  await q.close();
}

/*  ── ANNONCÉ AU MARCHÉ, ÇA SE VOIT DANS LES BOÎTES (0153) ─────────

    « je vois pas quand mes pokémons sont annoncés au marché dans mes
    boîtes » — 23 décembre. Une pastille à la couleur de la sorte, dans
    l'équipe comme dans une case ; la fiche dit jusqu'à quand et mène à
    l'annonce. LE POKÉMON N'EST PAS GRISÉ : il reste à elle.  */
{
  const reponse = structuredClone(CARNET);
  const annonce = (sorte, messageId) => ({
    sorte,
    prix: sorte === "vente" ? 1200 : null,
    jusquAu: "2027-01-21T23:30:00Z",
    sujetId: 92,
    messageId,
  });
  reponse.pokemon.find((x) => x.id === "p1").auMarche = annonce("vente", 9001);
  reponse.pokemon.find((x) => x.id === "p4").auMarche = annonce("echange", 9002);
  //  EN PENSION ET ANNONCÉ, ça n'arrive pas (la base refuse l'un ou
  //  l'autre) ; si la base le disait quand même, la pension l'emporte.
  reponse.pokemon.find((x) => x.id === "p2").auMarche = annonce("don", 9003);
  const { q } = await monter({ reponse });
  await q.click('[data-wm-carnet-onglet="mes-boites"]');
  await q.waitForTimeout(200);
  const equipe = await q.evaluate(() =>
    [...document.querySelectorAll(".wm-boites__place")].slice(0, 2).map((e) => ({
      marche: e.querySelector(".wm-boites__marche")?.className ?? null,
      gris: e.disabled,
    }))
  );
  dire(
    "DANS L'ÉQUIPE, UNE PASTILLE « MARCHÉ » À LA COULEUR DE LA VENTE, et rien sur celui en pension",
    /wm-boites__marche--vente/.test(equipe[0].marche ?? "") && equipe[0].gris === false &&
      equipe[1].marche === null,
    JSON.stringify(equipe),
  );
  await q.click('[data-wm-boites-onglet="2"]');
  await q.waitForTimeout(150);
  const casePleine = q.locator(".wm-boites__case--marche");
  const vu = await casePleine.evaluate((e) => {
    const m = e.querySelector(".wm-boites__case-marche");
    const n = e.querySelector(".wm-boites__case-niveau");
    const [rm, rn] = [m.getBoundingClientRect(), n.getBoundingClientRect()];
    const img = e.querySelector("img");
    return {
      dit: m.textContent,
      echange: m.classList.contains("wm-boites__case-marche--echange"),
      label: e.getAttribute("aria-label"),
      seChevauchent: !(rm.right <= rn.left || rn.right <= rm.left || rm.bottom <= rn.top ||
        rn.bottom <= rm.top),
      gris: img === null ? null : getComputedStyle(img).filter,
    };
  });
  dire(
    "DANS UNE CASE : la pastille en haut à gauche, sans toucher le niveau, et le lecteur d'écran l'entend",
    vu.dit === "Marché" && vu.echange && !vu.seChevauchent &&
      /au marché à l'échange/.test(vu.label ?? "") &&
      vu.gris === "none",
    JSON.stringify(vu),
  );
  await casePleine.click();
  await q.waitForTimeout(150);
  const fiche = await q.evaluate(() => {
    const d = document.querySelector(".wm-boites__dit--marche");
    return {
      texte: d?.textContent ?? "",
      lien: d?.querySelector("a")?.getAttribute("href") ?? "",
    };
  });
  dire(
    "LA FICHE DIT JUSQU'À QUAND, et mène à l'annonce",
    /annoncé au marché, à l'échange jusqu'au 22 janvier/.test(fiche.texte) &&
      fiche.lien === "/t92-#9002",
    JSON.stringify(fiche),
  );
  const contrastes = await q.evaluate(() => {
    const lum = (c) => {
      const [r, g, b] = c.match(/[\d.]+/g).slice(0, 3).map(Number).map((v) => {
        const x = v / 255;
        return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    return [".wm-boites__case-marche", ".wm-boites__marche"].map((sel) => {
      const s = getComputedStyle(document.querySelector(sel));
      const [h, l] = [lum(s.color), lum(s.backgroundColor)].sort((a, b) => b - a);
      return Math.round(((h + 0.05) / (l + 0.05)) * 100) / 100;
    });
  });
  dire(
    "LES PASTILLES SE LISENT (≥ 4,5:1)",
    contrastes.every((c) => c >= 4.5),
    contrastes.join(" · "),
  );
  await q.close();
}

/*  ── LE SPRITE D'UNE PLACE D'ÉQUIPE N'EST NI ÉCRASÉ NI COLLÉ ───────

    « Tu pourrais afficher correctement les sprites de l'équipe ? » —
    1er décembre. Relevé sur la vraie page : l'image était bien à
    56 × 56 mais SANS `object-fit`, donc à `fill`. Absol fait 59 × 92 :
    écrasé de 92 à 56 de haut, étiré de 59 à 56 de large.

    ON MESURE LA BOÎTE DE CONTENU, pas la déclaration : `offsetHeight`
    moins les deux marges donne la place réellement laissée au dessin,
    et c'est ce chiffre qui doit être plus petit que la case. Vérifier
    `padding: 6px` dans la feuille ne dirait rien — une image en
    `content-box` grandirait de 56 à 68 et le dessin toucherait quand
    même ses bords.  */
{
  const { q } = await monter();
  await q.click('[data-wm-carnet-onglet="mes-boites"]');
  await q.waitForTimeout(200);
  const vu = await q.evaluate(() => {
    const img = document.querySelector(".wm-boites__place img");
    if (img === null) return { pas: "aucune image dans une place d'équipe" };
    const s = getComputedStyle(img);
    const h = parseFloat(s.paddingTop) + parseFloat(s.paddingBottom);
    const l = parseFloat(s.paddingLeft) + parseFloat(s.paddingRight);
    return {
      fit: s.objectFit,
      boite: [img.offsetWidth, img.offsetHeight],
      dessin: [img.offsetWidth - l, img.offsetHeight - h],
      nat: [img.naturalWidth, img.naturalHeight],
    };
  });
  dire(
    "le sprite d'une place d'équipe garde ses proportions et respire dans sa case",
    vu.pas === undefined && vu.fit !== "fill" && vu.nat[0] > 0 &&
      vu.dessin[0] <= vu.boite[0] - 8 && vu.dessin[1] <= vu.boite[1] - 8,
    JSON.stringify(vu),
  );
  await q.close();
}

{
  //  TRENTE CASES PAR BOÎTE, QUINZE BOÎTES DEPUIS LA 0119, et c'est la
  //  boîte 2 qui porte le Pokémon rangé — changer d'onglet le montre.
  const { q } = await monter();
  await q.click('[data-wm-carnet-onglet="mes-boites"]');
  await q.waitForTimeout(200);
  const avant = await q.evaluate(() =>
    document.querySelectorAll(".wm-boites__case:not(.wm-boites__case--vide)").length
  );
  await q.click('[data-wm-boites-onglet="2"]');
  await q.waitForTimeout(150);
  const apres = await q.evaluate(() => ({
    pleines: document.querySelectorAll(".wm-boites__case:not(.wm-boites__case--vide)").length,
    choisie: document.querySelector('[data-wm-boites-onglet="2"]')?.getAttribute(
      "aria-pressed",
    ),
    dit: document.querySelector("[data-wm-boites-dit]")?.textContent?.trim(),
  }));
  dire(
    "LA BOÎTE 1 EST VIDE, LA BOÎTE 2 PORTE LE POKÉMON RANGÉ",
    avant === 0 && apres.pleines === 1 && apres.choisie === "true" &&
      //  450, ET PLUS 90. Le total suivait trois boîtes écrites en dur ;
      //  il suit maintenant ce que le carnet rend (0119).
      /1 Pokémon rangé sur 450 places/.test(apres.dit ?? ""),
    JSON.stringify({ avant, ...apres }),
  );
  await q.close();
}

{
  //  CHOISIR UN POKÉMON DE BOÎTE OUVRE SON DÉTAIL, et le bouton dit où
  //  il irait — pas « déplacer », qui ne dit rien de la destination.
  const { q } = await monter();
  await q.click('[data-wm-carnet-onglet="mes-boites"]');
  await q.click('[data-wm-boites-onglet="2"]');
  await q.waitForTimeout(150);
  await q.click(".wm-boites__case:not(.wm-boites__case--vide)");
  await q.waitForTimeout(150);
  const vu = await q.evaluate(() => ({
    nom: document.querySelector(".wm-boites__detail-nom")?.textContent?.trim(),
    bouton: document.querySelector("[data-wm-boites-equipe-vers]")?.textContent?.trim(),
    dit: document.querySelector(".wm-boites__detail .wm-boites__dit")?.textContent?.trim(),
    scene: document.querySelector(".wm-boites__faits a")?.getAttribute("href"),
  }));
  dire(
    "LE DÉTAIL DIT LE NIVEAU, LA SCÈNE, ET CE QUE LE BOUTON VA FAIRE",
    vu.nom === "EnBoite" && vu.bouton === "Mettre dans l'équipe →" &&
      vu.scene === "/t36-" && /place est libre/.test(vu.dit ?? ""),
    JSON.stringify(vu),
  );
  await q.close();
}

{
  //  ── LES ATTAQUES DANS LE DÉTAIL (0091) ─────────────────────────
  //
  //  QUATRE CASES TOUJOURS, remplies ou non. Celui-ci a les quatre
  //  prises et une capacité qui attend : l'écran doit proposer de
  //  remplacer, jamais remplacer tout seul — c'est la règle de la
  //  0087, et elle ne vaut que si l'écran la tient aussi.
  const { q } = await monter();
  await q.click('[data-wm-carnet-onglet="mes-boites"]');
  await q.waitForTimeout(150);
  await q.click(".wm-boites__equipe .wm-boites__place:not(.wm-boites__place--vide)");
  await q.waitForTimeout(150);
  const vu = await q.evaluate(() => {
    const lignes = [...document.querySelectorAll(".wm-boites__attaque")];
    return {
      cases: lignes.length,
      noms: lignes.map((l) => l.querySelector(".wm-boites__attaque-nom")?.textContent),
      types: lignes.map((l) => l.getAttribute("data-wm-type")),
      chiffres: lignes.map((l) =>
        l.querySelector(".wm-boites__attaque-chiffres")?.textContent ?? ""
      ),
      remplacer: [...document.querySelectorAll(".wm-boites__remplacer button")]
        .map((b) => b.textContent),
      ct: [...document.querySelectorAll(".wm-boites__ct button")].map((b) => b.textContent),
    };
  });
  dire(
    "LES QUATRE CASES SONT LÀ, AVEC LEUR TYPE ET LEURS CHIFFRES",
    vu.cases === 4 &&
      vu.noms.join("|") === "Charge|Éclair|Vive-Attaque|Abri" &&
      vu.types.join("|") === "normal|electrik|normal|normal",
    JSON.stringify({ cases: vu.cases, noms: vu.noms, types: vu.types }),
  );
  //  ZÉRO DE PUISSANCE N'EST PAS « Puissance 0 » : depuis la 0090 il
  //  veut dire « le combat ne sait pas la résoudre ». Abri est le cas.
  dire(
    "UNE CAPACITÉ SANS DÉGÂTS LE DIT, ELLE N'ANNONCE PAS « Puissance 0 »",
    vu.chiffres[3].startsWith("Sans dégâts") && vu.chiffres[0].startsWith("Puissance 40"),
    JSON.stringify(vu.chiffres),
  );
  dire(
    "CE QUI ATTEND PROPOSE LES QUATRE CASES, EN NOMMANT CE QU'ON PERD",
    vu.remplacer.join("|") ===
      "Remplacer Charge|Remplacer Éclair|Remplacer Vive-Attaque|Remplacer Abri",
    JSON.stringify(vu.remplacer),
  );
  dire(
    "ET LES CT DU SAC SONT PROPOSÉES AVEC LEUR NUMÉRO",
    vu.ct.join("|") === "CT02 — Jackpot|CT24 — Ronflement",
    JSON.stringify(vu.ct),
  );
  await q.close();
}

{
  //  UN POKÉMON À DEUX CAPACITÉS MONTRE DEUX CASES LIBRES, et aucun
  //  rayon de CT : il n'y en a pas dans le sac pour lui. Un bloc vide
  //  ferait chercher des boutons qui n'existent pas.
  const { q } = await monter();
  await q.click('[data-wm-carnet-onglet="mes-boites"]');
  await q.waitForTimeout(150);
  //  La troisième place de l'équipe est vide, la quatrième porte p3.
  //  LA QUATRIÈME PLACE EST CELLE DE p3 : les places sont posées de 1
  //  à 6 dans l'ordre, et le décor met p3 en place 4.
  await q.evaluate(() => {
    document.querySelectorAll(".wm-boites__equipe .wm-boites__place")[3]?.click();
  });
  await q.waitForTimeout(150);
  const vu = await q.evaluate(() => ({
    nom: document.querySelector(".wm-boites__detail-nom")?.textContent?.trim(),
    vides: document.querySelectorAll(".wm-boites__attaque--vide").length,
    cases: document.querySelectorAll(".wm-boites__attaque").length,
    ct: document.querySelectorAll(".wm-boites__ct").length,
  }));
  dire(
    "DEUX CAPACITÉS, DEUX CASES LIBRES, ET PAS DE RAYON DE CT",
    vu.cases === 4 && vu.vides === 2 && vu.ct === 0,
    JSON.stringify(vu),
  );
  await q.close();
}

{
  //  UNE CT CLIQUÉE PASSE PAR `utiliser_une_ct`, avec son numéro —
  //  jamais par une écriture sur `pokemon_capacite`, que le navigateur
  //  n'a pas le droit de toucher.
  const { q, appels } = await monter();
  await q.click('[data-wm-carnet-onglet="mes-boites"]');
  await q.waitForTimeout(150);
  await q.click(".wm-boites__equipe .wm-boites__place:not(.wm-boites__place--vide)");
  await q.waitForTimeout(150);
  await q.click(".wm-boites__ct button");
  await q.waitForTimeout(400);
  const appel = appels.find((a) => a.ou === "utiliser_une_ct");
  dire(
    "CLIQUER UNE CT APPELLE LA FONCTION AVEC SON NUMÉRO",
    appel?.corps?.p?.numero === 2 && appel?.corps?.p?.pokemonId === "p1",
    JSON.stringify(appel?.corps?.p ?? null),
  );
  await q.close();
}

{
  //  ET LE RANGEMENT PASSE PAR `ranger()`, avec la place libre trouvée
  //  côté page — jamais par une écriture directe sur la table.
  const { q, appels } = await monter();
  await q.click('[data-wm-carnet-onglet="mes-boites"]');
  await q.click('[data-wm-boites-onglet="2"]');
  await q.waitForTimeout(150);
  await q.click(".wm-boites__case:not(.wm-boites__case--vide)");
  await q.click("[data-wm-boites-equipe-vers]");
  await q.waitForTimeout(300);
  const appel = appels.find((a) => a.ou === "ranger");
  const noms = await q.evaluate(() =>
    [...document.querySelectorAll(".wm-boites__place .wm-boites__nom")]
      .map((e) => e.textContent.trim())
  );
  dire(
    "RANGER APPELLE LA FONCTION, ET VISE LA PREMIÈRE PLACE LIBRE",
    appel?.corps?.p?.pokemonId === "p4" && appel?.corps?.p?.emplacement === "equipe" &&
      appel?.corps?.p?.position === 3 && noms[2] === "EnBoite",
    JSON.stringify({ corps: appel?.corps?.p, noms }),
  );
  await q.close();
}

{
  //  UN REFUS DU SERVEUR NE DÉPLACE RIEN À L'ÉCRAN. « On ne repeint
  //  qu'après la réponse » : montrer un rangement que la base vient de
  //  refuser apprend à ne plus croire l'écran.
  const { q } = await monter();
  await q.click('[data-wm-carnet-onglet="mes-boites"]');
  await q.waitForTimeout(200);
  //  Le Pokémon en pension est à la place 2 : on le choisit par son
  //  bouton, qui est désactivé — donc on appelle le rangement comme le
  //  ferait un appel bricolé, et le décor refuse comme la base.
  const refus = await q.evaluate(async () => {
    const r = await fetch(
      "https://ajhajteavsbygvkhipzt.supabase.co/rest/v1/rpc/ranger",
      {
        method: "POST",
        headers: { apikey: "x", "Content-Type": "application/json" },
        body: JSON.stringify({
          p: { pokemonId: "p2", emplacement: "boite", boiteNo: 1, position: 1 },
        }),
      },
    );
    return { statut: r.status, corps: await r.text() };
  });
  const places = await q.evaluate(() =>
    [...document.querySelectorAll(".wm-boites__place .wm-boites__sous")]
      .map((e) => e.textContent.trim())
  );
  dire(
    "UN POKÉMON EN PENSION EST REFUSÉ PAR LA BASE, ET RESTE À SA PLACE",
    refus.statut === 400 && /EN_PENSION/.test(refus.corps) && places[1] === "En pension",
    JSON.stringify({ refus, places }),
  );
  await q.close();
}

{
  //  ── PASSER D'UNE BOÎTE À L'AUTRE, DEPUIS LA FICHE (22 décembre) ──
  //
  //  « Je voudrais aussi passer un pokémon d'une boîte à l'autre. » La
  //  fiche propose la boîte ; sa propre boîte est grisée, et le choix
  //  part par `ranger()` vers la première case libre de celle choisie.
  const { q, appels } = await monter();
  await q.click('[data-wm-carnet-onglet="mes-boites"]');
  await q.click('[data-wm-boites-onglet="2"]');
  await q.waitForTimeout(150);
  await q.click(".wm-boites__case:not(.wm-boites__case--vide)");
  await q.waitForTimeout(150);
  const grise = await q.evaluate(() =>
    document.querySelector('.wm-boites__vers-boite option[value="2"]')?.disabled
  );
  await q.selectOption(".wm-boites__vers-boite", "7");
  await q.click("[data-wm-boites-bouger]");
  await q.waitForTimeout(300);
  const appel = appels.find((a) => a.ou === "ranger");
  dire(
    "LA FICHE RANGE DANS LA BOÎTE CHOISIE, À SA PREMIÈRE CASE LIBRE",
    grise === true && appel?.corps?.p?.pokemonId === "p4" &&
      appel?.corps?.p?.emplacement === "boite" && appel?.corps?.p?.boiteNo === 7 &&
      appel?.corps?.p?.position === 1,
    JSON.stringify({ grise, corps: appel?.corps?.p }),
  );
  await q.close();
}

{
  //  ── LA BOÎTE DES ŒUFS (22 décembre) ────────────────────────────
  //
  //  « faudrait faire une boîte oeuf pour mettre les oeufs dedans ».
  //  Un onglet après la boîte 15, une grille comme les autres, et la
  //  fiche d'un œuf à droite.
  const oeufs = {
    oeufs: [
      {
        id: "aaaaaaaa-0000-4000-8000-000000000001",
        origine: "sauvage",
        zoneId: 9,
        mereEspeceId: null,
        trouveLe: "2026-12-22T19:06:24Z",
      },
      {
        id: "aaaaaaaa-0000-4000-8000-000000000002",
        origine: "elevage",
        zoneId: null,
        mereEspeceId: 25,
        trouveLe: "2026-12-20T10:00:00Z",
      },
      {
        id: "aaaaaaaa-0000-4000-8000-000000000003",
        origine: "mystere",
        zoneId: null,
        mereEspeceId: null,
        trouveLe: "2026-12-21T10:00:00Z",
      },
    ],
    peutEclore: false,
    joursAvantLaProchaine: 3,
  };
  const { q } = await monter({ oeufs });
  await q.click('[data-wm-carnet-onglet="mes-boites"]');
  await q.waitForSelector('[data-wm-boites-onglet="oeufs"]', { timeout: 3000 }).catch(() => {});
  const onglet = await q.evaluate(() =>
    document.querySelector('[data-wm-boites-onglet="oeufs"]')?.getAttribute("aria-label") ??
      null
  );
  await q.click('[data-wm-boites-onglet="oeufs"]');
  await q.waitForTimeout(150);
  const boite = await q.evaluate(() => ({
    titre: document.querySelector("[data-wm-boites-titre]")?.textContent,
    remplie: document.querySelector("[data-wm-boites-remplie]")?.textContent,
    outilsCaches: document.querySelector("[data-wm-boites-outils]")?.hidden,
    oeufs: [...document.querySelectorAll(".wm-boites__case--oeuf")].map((b) =>
      b.getAttribute("aria-label")
    ),
    vides: document.querySelectorAll(".wm-boites__case--vide").length,
    presse: document.querySelector('[data-wm-boites-onglet="oeufs"]')?.getAttribute(
      "aria-pressed",
    ),
  }));
  dire(
    "LA BOÎTE DES ŒUFS A SON ONGLET ET SA GRILLE, sans les outils de tri",
    onglet === "Œufs, 3" && boite.titre === "Œufs" && boite.remplie === "3 œufs" &&
      boite.outilsCaches === true && boite.presse === "true" &&
      boite.oeufs.join("|") === "Œuf sauvage|Œuf d'élevage|Œuf mystère" && boite.vides === 27,
    JSON.stringify({ onglet, ...boite }),
  );
  await q.click(".wm-boites__case--oeuf");
  await q.waitForTimeout(150);
  const fiche = await q.evaluate(() => {
    const d = document.querySelector("[data-wm-boites-detail]");
    return {
      nom: d?.querySelector(".wm-boites__detail-nom")?.textContent,
      faits: [...(d?.querySelectorAll(".wm-boites__faits div") ?? [])].map((l) =>
        l.textContent
      ),
      dit: d?.querySelector(".wm-boites__dit")?.textContent,
      dessin: d?.querySelector("svg.wm-oeuf__dessin") !== null,
    };
  });
  dire(
    "UN ŒUF CHOISI A SA FICHE : sa zone, sa date, et le délai de la semaine",
    fiche.nom === "Œuf sauvage" && fiche.dessin &&
      fiche.faits.join("|") === "ZoneForêt Marécageuse|Trouvé le22 déc." &&
      fiche.dit === "Prochaine éclosion dans 3 jours.",
    JSON.stringify(fiche),
  );
  await q.close();
}

{
  //  SANS ŒUF, PAS D'ONGLET : une boîte vide qu'on ne peut pas remplir
  //  d'ici ne dirait rien.
  const { q } = await monter();
  await q.click('[data-wm-carnet-onglet="mes-boites"]');
  await q.waitForTimeout(300);
  const onglet = await q.evaluate(() =>
    document.querySelector('[data-wm-boites-onglet="oeufs"]')
  );
  dire("sans œuf, pas d'onglet « Œufs »", onglet === null, String(onglet));
  await q.close();
}

{
  //  ── EN PENSION, IL RESTE À SA CASE, GRISÉ (0138) ─────────────────
  //
  //  « je vois pas mes pokémons dans la boîte quand ils sont en pension
  //  mais je vois leur nombre ». La base le rend à sa case ; la grille
  //  le dessine grisé, et l'onglet compte ce qu'elle dessine.
  const reponse = structuredClone(CARNET);
  reponse.pokemon.find((k) => k.id === "p4").enPension = true;
  const { q } = await monter({ reponse });
  await q.click('[data-wm-carnet-onglet="mes-boites"]');
  await q.click('[data-wm-boites-onglet="2"]');
  await q.waitForTimeout(150);
  const vu = await q.evaluate(() => {
    const cases = [
      ...document.querySelectorAll(".wm-boites__case:not(.wm-boites__case--vide)"),
    ];
    const grise = document.querySelector(".wm-boites__case--pension");
    const img = grise?.querySelector("img");
    return {
      dessines: cases.length,
      compte: document.querySelector('[data-wm-boites-onglet="2"] .wm-boites__boite-compte')
        ?.textContent?.trim(),
      label: grise?.getAttribute("aria-label") ?? null,
      filtre: img ? getComputedStyle(img).filter : null,
      etiquette: grise?.querySelector(".wm-boites__case-pension")?.textContent ?? null,
    };
  });
  dire(
    "UN POKÉMON EN PENSION SE VOIT DANS SA BOÎTE, GRISÉ, ET L'ONGLET COMPTE CE QU'ON VOIT",
    vu.dessines === 1 && vu.compte === "1" &&
      /en pension/.test(vu.label ?? "") && /grayscale/.test(vu.filtre ?? "") &&
      vu.etiquette === "Pension",
    JSON.stringify(vu),
  );
  await q.click(".wm-boites__case--pension");
  await q.waitForTimeout(150);
  const phrase = await q.evaluate(() =>
    [...document.querySelectorAll("[data-wm-boites-detail] .wm-boites__dit")]
      .map((p) => p.textContent).find((t) => /pension/.test(t ?? "")) ?? null
  );
  dire(
    "SA FICHE DIT QU'IL GARDE SA CASE DANS SA BOÎTE, pas « dans l'équipe »",
    phrase ===
      "Il est en pension : il garde sa case dans la boîte 2 jusqu'à ce que tu le récupères.",
    String(phrase),
  );
  await q.close();
}

{
  //  ── LE SURNOM GARDE SON ESPÈCE, ET L'ORIGINE SE DIT (0134) ──────
  const reponse = structuredClone(CARNET);
  const enBoite = reponse.pokemon.find((k) => k.id === "p4");
  enBoite.origine = "oeuf";
  const { q } = await monter({ reponse });
  await q.click('[data-wm-carnet-onglet="mes-boites"]');
  await q.click('[data-wm-boites-onglet="2"]');
  await q.waitForTimeout(150);
  await q.click(".wm-boites__case:not(.wm-boites__case--vide)");
  await q.waitForTimeout(150);
  const vu = await q.evaluate(() => ({
    nom: document.querySelector(".wm-boites__detail-nom")?.textContent?.trim(),
    espece: document.querySelector(".wm-boites__detail-espece")?.textContent?.trim(),
    faits: [...document.querySelectorAll(".wm-boites__faits dt")].map((d) => d.textContent),
    scene: document.querySelector(".wm-boites__faits a") !== null,
  }));
  dire(
    "UN SURNOMMÉ GARDE SON ESPÈCE À CÔTÉ DU SURNOM",
    vu.nom === "EnBoite" && typeof vu.espece === "string" && vu.espece !== "",
    JSON.stringify(vu),
  );
  dire(
    "UN ŒUF SE DIT « ÉCLOS LE », ET N'A PAS DE SCÈNE DE CAPTURE",
    JSON.stringify(vu.faits) === JSON.stringify(["Origine", "Éclos le"]) && !vu.scene,
    JSON.stringify(vu),
  );
  await q.close();
}

{
  //  ── ÉVOLUER DEPUIS SA FICHE (0189) ──────────────────────────────
  //
  //  « on doit pouvoir gérer les évolutions seul dans le carnet de
  //  bord (avec l'annonce dans le dashboard et l'action dans mes
  //  boîtes) » — 27 décembre.
  const { q, appels } = await monter();
  await q.click('[data-wm-carnet-onglet="mes-boites"]');
  await q.waitForTimeout(150);
  await q.click(".wm-boites__equipe .wm-boites__place:not(.wm-boites__place--vide) >> nth=0");
  await q.waitForSelector("[data-wm-boites-evolution] .wm-boites__evolution-forme", {
    timeout: 3000,
  })
    .catch(() => {});
  const vu = await q.evaluate(() => ({
    formes: [...document.querySelectorAll(".wm-boites__evolution-nom")].map((n) =>
      n.textContent
    ),
    manque: document.querySelector(".wm-boites__evolution-manque")?.textContent,
    boutons: document.querySelectorAll("[data-wm-boites-evoluer]").length,
  }));
  dire(
    "LA FICHE DIT CHAQUE FORME, CE QUI MANQUE, ET UN BOUTON QUAND TOUT EST RÉUNI",
    vu.formes.length === 2 && vu.boutons === 1 &&
      vu.manque === "Ça se fait au marché des dresseurs, pas d'ici.",
    JSON.stringify(vu),
  );
  await q.click("[data-wm-boites-evoluer]").catch(() => {});
  await q.waitForTimeout(300);
  const parti = appels.find((a) => a.ou === "faire_evoluer");
  dire(
    "LE BOUTON FAIT ÉVOLUER : il envoie le Pokémon et l'espèce visée, et le dit",
    parti?.corps?.p?.versEspeceId === 10500 && typeof parti?.corps?.p?.pokemonId === "string" &&
      (await q.textContent("body")).includes("évolue en Onix d'essai"),
    JSON.stringify(parti),
  );
  await q.close();
}

{
  //  ── LUI FAIRE TENIR L'OBJET DE L'ÉCHANGE (0198) ─────────────────
  //
  //  « faut mettre en place le fait qu'un pokémon puisse tenir un
  //  objet pour que à l'échange […] il puisse évoluer » — 29 décembre.
  //  Une Peau Métal dans le sac : la fiche de l'Onix propose de la lui
  //  faire tenir, et seulement elle — pas la Potion.
  const reponse = structuredClone(CARNET);
  reponse.sac.push({ objetId: 990100, quantite: 1 });
  const { q, appels } = await monter({ reponse });
  await q.click('[data-wm-carnet-onglet="mes-boites"]');
  await q.waitForTimeout(150);
  await q.click(".wm-boites__equipe .wm-boites__place:not(.wm-boites__place--vide) >> nth=0");
  await q.waitForSelector("[data-wm-boites-tenir]", { timeout: 3000 }).catch(() => {});
  const vu = await q.evaluate(() =>
    [...document.querySelectorAll("[data-wm-boites-tenir]")].map((b) => ({
      id: b.getAttribute("data-wm-boites-tenir"),
      mot: b.textContent,
    }))
  );
  dire(
    "LA FICHE PROPOSE DE TENIR L'OBJET DE L'ÉCHANGE, et rien d'autre",
    vu.length === 1 && vu[0].id === "990100" && vu[0].mot === "Lui faire tenir Peau Métal",
    JSON.stringify(vu),
  );
  await q.click("[data-wm-boites-tenir]").catch(() => {});
  await q.waitForTimeout(300);
  const parti = appels.find((a) => a.ou === "tenir_un_objet");
  dire(
    "LE BOUTON LE LUI DONNE : il envoie le Pokémon et l'objet",
    parti?.corps?.p?.objetId === 990100 && typeof parti?.corps?.p?.pokemonId === "string",
    JSON.stringify(parti),
  );
  await q.close();
}

{
  //  ── LA RECHERCHE (22 décembre) ──────────────────────────────────
  //
  //  Elle cherche dans LES QUINZE BOÎTES, pas dans celle qui est
  //  ouverte : « EnBoite » vit en boîte 2 et on est sur la 1.
  const { q } = await monter();
  await q.click('[data-wm-carnet-onglet="mes-boites"]');
  await q.waitForTimeout(150);
  await q.fill("[data-wm-boites-cherche]", "enbo");
  await q.waitForTimeout(150);
  const trouve = await q.evaluate(() => ({
    titre: document.querySelector("[data-wm-boites-titre]")?.textContent,
    compte: document.querySelector("[data-wm-boites-remplie]")?.textContent,
    cases: [...document.querySelectorAll(".wm-boites__grille .wm-boites__case")]
      .map((b) => b.querySelector(".wm-boites__case-boite")?.textContent),
    point: [...document.querySelectorAll(".wm-boites__boite--trouve")]
      .map((b) => b.getAttribute("data-wm-boites-onglet")),
  }));
  dire(
    "LA RECHERCHE TROUVE DANS TOUTES LES BOÎTES, ET DIT LAQUELLE",
    trouve.titre === "Recherche" && trouve.compte === "1 résultat" &&
      JSON.stringify(trouve.cases) === '["B2"]' && JSON.stringify(trouve.point) === '["2"]',
    JSON.stringify(trouve),
  );
  await q.fill("[data-wm-boites-niv-min]", "10");
  await q.waitForTimeout(150);
  const filtre = await q.evaluate(() => ({
    cases: document.querySelectorAll(".wm-boites__grille .wm-boites__case").length,
    rien: document.querySelector(".wm-boites__rien")?.textContent,
  }));
  dire(
    "LE NIVEAU FILTRE AUSSI — il est niveau 9, « niveau 10 au moins » l'écarte",
    filtre.cases === 0 && /Aucun/.test(filtre.rien ?? ""),
    JSON.stringify(filtre),
  );
  await q.click('[data-wm-boites-onglet="2"]');
  await q.waitForTimeout(150);
  const apres = await q.evaluate(() => ({
    titre: document.querySelector("[data-wm-boites-titre]")?.textContent,
    champ: document.querySelector("[data-wm-boites-cherche]")?.value,
    cases: document.querySelectorAll(".wm-boites__grille .wm-boites__case").length,
  }));
  dire(
    "CLIQUER UNE BOÎTE VIDE LA RECHERCHE ET L'OUVRE",
    apres.titre === "Boîte 2" && apres.champ === "" && apres.cases === 30,
    JSON.stringify(apres),
  );
  await q.close();
}

{
  //  ── LE TRI RANGE VRAIMENT (0134) ────────────────────────────────
  //
  //  Le décor répond comme `trier_les_boites` : les nouvelles places.
  //  L'écran doit les appliquer, pas se contenter de l'appel.
  const { q, appels } = await monter();
  await q.route("**/rest/v1/rpc/trier_les_boites", async (route) => {
    const corps = JSON.parse(route.request().postData() ?? "{}");
    appels.push({ ou: "trier", corps });
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        tries: 1,
        ordre: corps.p?.ordre,
        boite: corps.p?.boite,
        places: [{ id: "p4", boite: 2, place: 1 }],
      }),
    });
  });
  await q.click('[data-wm-carnet-onglet="mes-boites"]');
  await q.click('[data-wm-boites-onglet="2"]');
  await q.waitForTimeout(150);
  await q.click("[data-wm-boites-trier] summary");
  await q.selectOption("[data-wm-boites-ordre]", "niveau");
  await q.click("[data-wm-boites-trier-ok]");
  await q.waitForTimeout(300);
  const appel = appels.find((a) => a.ou === "trier");
  const vu = await q.evaluate(() => ({
    premiere: document.querySelector(".wm-boites__grille li:first-child .wm-boites__case")
      ?.getAttribute("aria-label"),
    mot: document.querySelector("[data-wm-boites-mot]")?.textContent,
  }));
  dire(
    "TRIER APPELLE `trier_les_boites` AVEC L'ORDRE, LA BOÎTE ET LE JOUEUR",
    appel?.corps?.p?.ordre === "niveau" && appel?.corps?.p?.boite === 2 &&
      typeof appel?.corps?.p?.joueurId === "string",
    JSON.stringify(appel?.corps?.p ?? null),
  );
  dire(
    "ET L'ÉCRAN APPLIQUE LES PLACES RENDUES, PUIS DIT QUE C'EST ENREGISTRÉ",
    /^EnBoite/.test(vu.premiere ?? "") &&
      /Boîte 2 triée par niveau\. Enregistré\./.test(vu.mot ?? ""),
    JSON.stringify(vu),
  );
  await q.close();
}

// ── 7 · Mes RP ──────────────────────────────────────────────────────

const RP = [
  {
    sujet_id: 996,
    titre: "La brume ne lève pas",
    forum_id: 34,
    forum_nom: "Montagnes Embrumées",
    reponses: 3,
    dernier_le: "2026-10-28T13:34:00Z",
    dernier_auteur: "Murphy",
    dernier_message: 15582,
    extrait: "Le vent se lève.",
    etat: "en-cours",
    ordre: 0,
  },
  {
    sujet_id: 977,
    titre: "Un café, deux silences",
    forum_id: 5,
    forum_nom: "Phenacit",
    reponses: 8,
    dernier_le: "2026-11-01T09:00:00Z",
    dernier_auteur: "Eliott Vanner",
    dernier_message: 15600,
    extrait: "",
    etat: "en-cours",
    ordre: 0,
  },
  {
    sujet_id: 1200,
    titre: "Ce qui vient après",
    forum_id: 0,
    forum_nom: "",
    reponses: 0,
    dernier_le: null,
    dernier_auteur: "",
    dernier_message: null,
    extrait: "",
    etat: "prevu",
    ordre: 0,
  },
];

//  ── LE PSEUDO DU CARNET SUIT CELUI DU FORUM ───────────────────────
//
//  « J'ai changé mon pseudo mais il a pas changé dans le carnet de
//  bord » · « "mes RP" en liste ne fonctionne pas » · « j'ai découvert
//  "personne n'a écrit" alors qu'Arceus a posté après moi »,
//  13 novembre. Un seul défaut, trois symptômes.
//
//  `joueur.pseudo` est écrit une seule fois par `lier_compte` et plus
//  jamais relu. On reproduit donc l'état exact d'une personne qui
//  vient de se renommer : le carnet porte L'ANCIEN nom, le forum en
//  annonce un NEUF, et les RP — relevés sur le forum — portent le
//  NEUF eux aussi.
//
//  SANS LE CORRECTIF, PLUS RIEN NE CORRESPOND : chaque RP dont elle
//  est la dernière autrice se lit « à moi d'écrire », et la vue liste
//  n'a plus rien à filtrer.
{
  const ancien = { ...CARNET, dresseur: { ...CARNET.dresseur, pseudo: "Ancien Pseudo" } };
  const rpRenommes = RP.map((r) =>
    r.dernier_auteur === "Eliott Vanner" ? { ...r, dernier_auteur: "Nouveau Pseudo" } : r
  );
  const { q } = await monter({
    reponse: ancien,
    compte: { id: 42, pseudo: "Nouveau Pseudo" },
    lesRp: rpRenommes,
  });
  await q.click('[data-wm-carnet-onglet="mes-rp"]');
  await q.waitForTimeout(300);
  const vu = await q.evaluate(() => ({
    nom: document.querySelector("[data-wm-carnet-nom]")?.textContent?.trim() ?? "",
    autres: [
      ...document.querySelectorAll('[data-wm-rp-partie="chez-les-autres"] [data-wm-rp-sujet]'),
    ]
      .map((e) => e.getAttribute("data-wm-rp-sujet")),
  }));
  dire(
    "LE CARNET PORTE LE PSEUDO D'AUJOURD'HUI, pas celui du jour de la liaison",
    vu.nom === "Nouveau Pseudo",
    JSON.stringify(vu),
  );
  dire(
    "et « chez les autres » redevient possible — sinon tout basculait vers elle",
    //  « À l'autre » ne peut apparaître QUE si le dernier auteur est
    //  reconnu comme elle. Avec le pseudo figé, aucun ne l'était :
    //  c'est le symptôme « mes RP ne fonctionne pas ». Un seul suffit
    //  à prouver que la comparaison retombe sur ses pieds.
    vu.autres.includes("977"),
    JSON.stringify(vu.autres),
  );
  await q.close();
}

{
  //  0173 · « À MOI » SE CALCULE TOUJOURS DEPUIS LE DERNIER AUTEUR,
  //  mais il se lit maintenant à la PARTIE où le RP tombe : « à toi
  //  d'écrire », « chez les autres », « le reste ».
  const { q } = await monter({ lesRp: RP });
  await q.click('[data-wm-carnet-onglet="mes-rp"]');
  await q.click('[data-wm-rp-vue="attente"]');
  await q.waitForTimeout(300);
  const vu = await q.evaluate(() => {
    const ids = (partie) =>
      [...document.querySelectorAll(`[data-wm-rp-partie="${partie}"] [data-wm-rp-sujet]`)]
        .map((e) => e.getAttribute("data-wm-rp-sujet"));
    return {
      aMoi: ids("a-moi"),
      autres: ids("chez-les-autres"),
      plis: [...document.querySelectorAll("[data-wm-rp-pli]")].map((b) => b.textContent.trim()),
      compte: document.querySelector("[data-wm-rp-compte]")?.textContent?.trim(),
      lien: document.querySelector('[data-wm-rp-partie="a-moi"] .wm-rp__urgent-titre')
        ?.getAttribute("href"),
      qui: document.querySelector(".wm-rp__urgent-qui")?.textContent?.trim(),
      extrait: document.querySelector(".wm-rp__urgent-extrait")?.textContent?.trim(),
      repondre: document.querySelector('[data-wm-rp-repondre="996"]')?.getAttribute("href"),
    };
  });
  dire(
    "« À TOI D'ÉCRIRE », « CHEZ LES AUTRES », PUIS LE RESTE : CHAQUE RP TOMBE À SA PLACE",
    vu.aMoi.join() === "996" && vu.autres.join() === "977" && vu.plis.join() === "Prévu 1" &&
      /1 où c'est à toi/.test(vu.compte ?? "") && vu.lien === "/t996-#15582" &&
      /^À répondre\s*Murphy a écrit le 28 octobre/.test(vu.qui ?? "") &&
      vu.extrait === "« Le vent se lève. »" &&
      vu.repondre === "/t996-#15582",
    JSON.stringify(vu),
  );
  await q.close();
}

{
  //  « UN TAG "À JOUR" OU "À RÉPONDRE" » ET « TRIER LES RPS : ALPHABÉTIQUE,
  //  PAR ORDRE DE DERNIÈRE RÉPONSE » — 26 décembre.
  const { q } = await monter({ lesRp: RP });
  await q.click('[data-wm-carnet-onglet="mes-rp"]');
  await q.click('[data-wm-rp-vue="attente"]');
  await q.waitForTimeout(300);
  const tours = await q.evaluate(() =>
    Object.fromEntries([...document.querySelectorAll("[data-wm-rp-attente] [data-wm-rp-sujet]")]
      .map((
        e,
      ) => [
        e.getAttribute("data-wm-rp-sujet"),
        e.querySelector("[data-wm-rp-tour]")?.textContent?.trim() ?? null,
      ]))
  );
  await q.click('[data-wm-rp-vue="tableau"]');
  await q.selectOption("[data-wm-rp-tri]", "alpha");
  await q.waitForTimeout(250);
  const alpha = await q.evaluate(() =>
    [...document.querySelectorAll('[data-wm-rp-colonne="en-cours"] [data-wm-rp-carte]')]
      .map((c) => c.getAttribute("data-wm-rp-carte"))
  );
  await q.selectOption("[data-wm-rp-tri]", "recent");
  await q.waitForTimeout(250);
  const recent = await q.evaluate(() =>
    [...document.querySelectorAll('[data-wm-rp-colonne="en-cours"] [data-wm-rp-carte]')]
      .map((c) => c.getAttribute("data-wm-rp-carte"))
  );
  const retenu = await q.evaluate(() => localStorage.getItem("wm.rp.tri"));
  await q.selectOption("[data-wm-rp-tri]", "defaut");
  dire(
    "« À JOUR » / « À RÉPONDRE » SUR CHAQUE RP QUI VIT, ET LE TRI SE CHOISIT ET SE RETIENT",
    tours["996"] === "À répondre" && tours["977"] === "À jour" &&
      alpha.join() === "996,977" && recent.join() === "977,996" && retenu === "recent",
    JSON.stringify({ tours, alpha, recent, retenu }),
  );
  await q.close();
}

{
  //  « DANS LE FIL, CACHE PAS LES RPS SOLO » — 26 décembre : ils ont leur
  //  partie visible, et ne sont plus un pli du reste.
  const { q } = await monter({
    lesRp: [...RP, {
      sujet_id: 402,
      titre: "Ce que cache la vase",
      forum_id: 9,
      forum_nom: "Forêt Marécageuse",
      reponses: 7,
      dernier_le: "2026-12-20T10:00:00Z",
      dernier_auteur: "Arceus",
      dernier_message: 3,
      extrait: "",
      etat: "solo",
      ordre: 0,
    }],
  });
  await q.click('[data-wm-carnet-onglet="mes-rp"]');
  await q.click('[data-wm-rp-vue="attente"]');
  await q.waitForTimeout(300);
  const vu = await q.evaluate(() => ({
    parties: [...document.querySelectorAll("[data-wm-rp-partie]")]
      .map((p) => p.getAttribute("data-wm-rp-partie")),
    solo: [...document.querySelectorAll('[data-wm-rp-partie="solo"] [data-wm-rp-sujet]')]
      .map((e) => e.textContent.includes("7 messages")),
    pliSolo: document.querySelector('[data-wm-rp-pli="solo"]') !== null,
  }));
  dire(
    "LES SOLOS SONT VISIBLES DANS LE FIL, ENTRE « CHEZ LES AUTRES » ET LE RESTE",
    vu.parties.join() === "a-moi,chez-les-autres,solo,reste" && vu.solo.join() === "true" &&
      vu.pliSolo === false,
    JSON.stringify(vu),
  );
  await q.close();
}

{
  //  « UN TUTO AVEC DES EXPLICATIONS, DES POINTS, DES NUMÉROS, DES
  //  CAPTURES » — 26 décembre. Le « ? » du Pokédex porte cinq étapes,
  //  chacune avec sa capture et autant de repères que de points, puis
  //  « Bon à savoir » en encart dont chaque point ouvre en gras.
  const { q } = await monter({});
  await q.click('[data-wm-carnet-onglet="mon-pokedex"]');
  await q.waitForTimeout(300);
  await q.click('[data-wm-carnet-page="mon-pokedex"] .wm-tuto__bouton');
  await q.waitForTimeout(200);
  const vu = await q.evaluate(() => {
    const a = document.getElementById("wm-aide-mon-pokedex");
    return {
      ouvert: a?.hidden === false,
      etapes: [...(a?.querySelectorAll(".wm-aide__etape") ?? [])].map((e) => ({
        no: e.querySelector(".wm-aide__etape-no")?.textContent,
        image: /img\/aide\/pokedex-[a-z]+\.png$/.test(e.querySelector("img")?.src ?? ""),
        points: e.querySelectorAll(".wm-aide__reperes li").length,
      })),
      gras: [...(a?.querySelectorAll(".wm-aide__savoir li strong") ?? [])].length,
      taille: a ? getComputedStyle(a.querySelector(".wm-aide__reperes li")).fontSize : null,
    };
  });
  dire(
    "LE « ? » DU POKÉDEX : CINQ ÉTAPES ILLUSTRÉES ET NUMÉROTÉES, PUIS « BON À SAVOIR » EN ENCART",
    vu.ouvert && vu.etapes.length === 5 && vu.etapes.every((e) => e.image && e.points >= 3) &&
      vu.etapes[0].no === "Étape 1" && vu.gras === 5 && vu.taille === "11.5px",
    JSON.stringify(vu),
  );
  await q.close();
}

{
  //  « ON FAIT LA MÊME CHOSE POUR "MON SAC" » — 26 décembre : quatre
  //  étapes illustrées, et « Bon à savoir » en encart.
  const { q } = await monter({});
  await q.click('[data-wm-carnet-onglet="mon-sac"]');
  await q.waitForTimeout(300);
  await q.click('[data-wm-carnet-page="mon-sac"] .wm-tuto__bouton');
  await q.waitForTimeout(200);
  const vu = await q.evaluate(() => {
    const a = document.getElementById("wm-aide-mon-sac");
    return {
      ouvert: a?.hidden === false,
      etapes: [...(a?.querySelectorAll(".wm-aide__etape") ?? [])].map((e) => ({
        image: /img\/aide\/sac-[a-z-]+\.png$/.test(e.querySelector("img")?.src ?? ""),
        points: e.querySelectorAll(".wm-aide__reperes li").length,
      })),
      gras: [...(a?.querySelectorAll(".wm-aide__savoir li strong") ?? [])].length,
    };
  });
  dire(
    "LE « ? » DE MON SAC : QUATRE ÉTAPES ILLUSTRÉES ET NUMÉROTÉES, PUIS « BON À SAVOIR » EN ENCART",
    vu.ouvert && vu.etapes.length === 4 && vu.etapes.every((e) => e.image && e.points >= 2) &&
      vu.gras === 5,
    JSON.stringify(vu),
  );
  await q.close();
}

{
  //  « MAINTENANT TU ME PRÉPARES LE TUTO DE MES BOÎTES » — 27 décembre.
  const { q } = await monter({});
  await q.click('[data-wm-carnet-onglet="mes-boites"]');
  await q.waitForTimeout(300);
  await q.click('[data-wm-carnet-page="mes-boites"] .wm-tuto__bouton');
  await q.waitForTimeout(200);
  const vu = await q.evaluate(() => {
    const a = document.getElementById("wm-aide-mes-boites");
    return {
      ouvert: a?.hidden === false,
      etapes: [...(a?.querySelectorAll(".wm-aide__etape") ?? [])].map((e) => ({
        image: /img\/aide\/boites-[a-z]+\.png$/.test(e.querySelector("img")?.src ?? ""),
        points: e.querySelectorAll(".wm-aide__reperes li").length,
      })),
      gras: [...(a?.querySelectorAll(".wm-aide__savoir li strong") ?? [])].length,
    };
  });
  dire(
    "LE « ? » DE MES BOÎTES : QUATRE ÉTAPES ILLUSTRÉES ET NUMÉROTÉES, PUIS « BON À SAVOIR » EN ENCART",
    //  SEPT « BON À SAVOIR » depuis le 27 décembre : « Évoluer » et « Un
    //  échange » rejoignent les cinq d'avant (0189).
    vu.ouvert && vu.etapes.length === 4 && vu.etapes.every((e) => e.image && e.points >= 2) &&
      vu.gras === 7,
    JSON.stringify(vu),
  );
  await q.close();
}

{
  //  « TU PEUX PRÉPARER LE TUTO POUR LA PAGE DE LA FICHE DE LIENS ? »
  //  — 27 décembre. Le « ? » du sous-onglet « La fiche ».
  const { q } = await monter({});
  await q.click('[data-wm-carnet-onglet="mes-liens"]');
  await q.waitForTimeout(300);
  await q.click('[data-wm-aide-page="mes-liens"] .wm-tuto__bouton');
  await q.waitForTimeout(200);
  const vu = await q.evaluate(() => {
    const a = document.getElementById("wm-aide-mes-liens");
    return {
      ouvert: a?.hidden === false,
      etapes: [...(a?.querySelectorAll(".wm-aide__etape") ?? [])].map((e) => ({
        image: /img\/aide\/fiche-[a-z-]+\.png$/.test(e.querySelector("img")?.src ?? ""),
        points: e.querySelectorAll(".wm-aide__reperes li").length,
      })),
      gras: [...(a?.querySelectorAll(".wm-aide__savoir li strong") ?? [])].length,
    };
  });
  dire(
    "LE « ? » DE LA FICHE DE LIENS : SIX ÉTAPES ILLUSTRÉES ET NUMÉROTÉES, PUIS « BON À SAVOIR » EN ENCART",
    vu.ouvert && vu.etapes.length === 6 && vu.etapes.every((e) => e.image && e.points >= 3) &&
      vu.gras === 5,
    JSON.stringify(vu),
  );
  await q.close();
}

{
  //  Le « ? » de « Gestion des liens » — 27 décembre, même modèle.
  const { q } = await monter({});
  await q.click('[data-wm-carnet-onglet="mes-liens"]');
  await q.waitForTimeout(300);
  await q.click('[data-wm-sous="gestion"]');
  await q.waitForTimeout(200);
  await q.click('[data-wm-aide-page="gestion-des-liens"] .wm-tuto__bouton');
  await q.waitForTimeout(200);
  const vu = await q.evaluate(() => {
    const a = document.getElementById("wm-aide-gestion-des-liens");
    return {
      ouvert: a?.hidden === false,
      etapes: [...(a?.querySelectorAll(".wm-aide__etape") ?? [])].map((e) => ({
        image: /img\/aide\/gestion-[a-z]+\.png$/.test(e.querySelector("img")?.src ?? ""),
        points: e.querySelectorAll(".wm-aide__reperes li").length,
      })),
      gras: [...(a?.querySelectorAll(".wm-aide__savoir li strong") ?? [])].length,
    };
  });
  dire(
    "LE « ? » DE GESTION DES LIENS : CINQ ÉTAPES ILLUSTRÉES ET NUMÉROTÉES, PUIS « BON À SAVOIR » EN ENCART",
    vu.ouvert && vu.etapes.length === 5 && vu.etapes.every((e) => e.image && e.points >= 2) &&
      vu.gras === 5,
    JSON.stringify(vu),
  );
  await q.close();
}

{
  //  « MAINTENANT, "MES RPS" » — 27 décembre. L'aide écrite à la main
  //  dans la page laisse la place au même « ? » que les autres onglets.
  const { q } = await monter({});
  await q.click('[data-wm-carnet-onglet="mes-rp"]');
  await q.waitForTimeout(300);
  await q.click('[data-wm-carnet-page="mes-rp"] .wm-tuto__bouton');
  await q.waitForTimeout(200);
  const vu = await q.evaluate(() => {
    const a = document.getElementById("wm-aide-mes-rp");
    return {
      ouvert: a?.hidden === false,
      boutons: document.querySelectorAll('[data-wm-carnet-page="mes-rp"] [data-wm-tuto-ouvrir]')
        .length,
      ancien: document.getElementById("wm-tuto-rp") !== null,
      etapes: [...(a?.querySelectorAll(".wm-aide__etape") ?? [])].map((e) => ({
        image: /img\/aide\/rp-[a-z]+\.png$/.test(e.querySelector("img")?.src ?? ""),
        points: e.querySelectorAll(".wm-aide__reperes li").length,
      })),
      gras: [...(a?.querySelectorAll(".wm-aide__savoir li strong") ?? [])].length,
    };
  });
  dire(
    "LE « ? » DE MES RP : UN SEUL BOUTON, QUATRE ÉTAPES ILLUSTRÉES, « BON À SAVOIR » EN ENCART",
    vu.ouvert && vu.boutons === 1 && !vu.ancien && vu.etapes.length === 4 &&
      vu.etapes.every((e) => e.image && e.points >= 4) && vu.gras === 5,
    JSON.stringify(vu),
  );
  await q.close();
}

{
  //  « Fais le tuto de la page du carnet "Écrire" » — 29 décembre. Les
  //  captures font 1 500 px : le lien les ouvre en grand, et sur un
  //  écran fin une image à sa taille simple se lit floue.
  const { q } = await monter({ brouillons: TROIS });
  await q.click('[data-wm-carnet-onglet="ecrire"]');
  await q.waitForTimeout(300);
  await q.click('[data-wm-carnet-page="ecrire"] .wm-tuto__bouton');
  await q.waitForTimeout(200);
  const vu = await q.evaluate(() => {
    const a = document.getElementById("wm-aide-ecrire");
    return {
      ouvert: a?.hidden === false,
      etapes: [...(a?.querySelectorAll(".wm-aide__etape") ?? [])].map((e) => ({
        image: e.querySelector("img")?.src.match(/img\/aide\/ecrire-[a-z-]+\.png$/)?.[0] ?? "",
        points: e.querySelectorAll(".wm-aide__reperes li").length,
      })),
    };
  });
  const larges = vu.etapes.map((e) =>
    e.image === "" ? 0 : new DataView(Deno.readFileSync(R + e.image).buffer).getUint32(16)
  );
  dire(
    "LE « ? » D'ÉCRIRE : DOUZE ÉTAPES, CHACUNE AVEC SA CAPTURE NETTE",
    vu.ouvert && vu.etapes.length === 12 && vu.etapes.every((e) => e.points >= 3) &&
      new Set(vu.etapes.map((e) => e.image)).size === 12 && larges.every((l) => l >= 1400),
    JSON.stringify({ ...vu, larges }),
  );
  if (Deno.args.includes("--photo")) await q.screenshot({ path: "/tmp/tuto-ecrire.png" });
  await q.close();
}

{
  //  LE TIRET N'EST PAS DÉCORATIF (13 novembre : `/t996` rend 404). On
  //  vérifie la RÈGLE sur toutes les adresses de sujet de l'onglet, des
  //  deux vues.
  const { q } = await monter({ lesRp: RP });
  await q.click('[data-wm-carnet-onglet="mes-rp"]');
  await q.click('[data-wm-rp-vue="attente"]');
  await q.click('[data-wm-rp-pli="prevu"]');
  await q.waitForTimeout(300);
  const lire = () =>
    q.evaluate(() =>
      [...document.querySelectorAll('[data-wm-carnet-page="mes-rp"] a[href^="/t"]')]
        .map((a) => a.getAttribute("href"))
    );
  const attente = await lire();
  await q.click('[data-wm-rp-vue="tableau"]');
  await q.waitForTimeout(200);
  const tableau = await lire();
  const toutes = [...attente, ...tableau];
  dire(
    "AUCUN LIEN DE SUJET NE PART SANS SON TIRET — sinon le forum rend 404",
    attente.length >= 4 && tableau.length >= 3 &&
      toutes.every((h) => /^\/t\d+-(#\d+)?$/.test(h ?? "")),
    JSON.stringify(toutes),
  );
  await q.close();
}

{
  //  LA RECHERCHE REMPLACE LES FILTRES : le titre, le lieu, les gens,
  //  sans accents. « embrumees » trouve les Montagnes Embrumées.
  const { q } = await monter({ lesRp: RP });
  await q.click('[data-wm-carnet-onglet="mes-rp"]');
  await q.click('[data-wm-rp-vue="attente"]');
  await q.waitForTimeout(300);
  await q.fill("[data-wm-rp-cherche]", "embrumees");
  await q.waitForTimeout(400);
  const vu = await q.evaluate(() => ({
    sujets: [...document.querySelectorAll("[data-wm-rp-attente] [data-wm-rp-sujet]")]
      .map((e) => e.getAttribute("data-wm-rp-sujet")),
    compte: document.querySelector("[data-wm-rp-compte]")?.textContent?.trim(),
  }));
  dire(
    "LA RECHERCHE GARDE CE QUI CORRESPOND, PAR LE LIEU AUSSI, SANS ACCENTS",
    vu.sujets.join() === "996" && /1 RP pour « embrumees »/.test(vu.compte ?? ""),
    JSON.stringify(vu),
  );
  await q.close();
}

{
  //  POSER UN ÉTAT L'ÉCRIT DANS LA BASE, et seulement lui (0037). Le
  //  menu est sur chaque RP : c'est le chemin au clavier.
  const { q, appels } = await monter({ lesRp: RP });
  await q.click('[data-wm-carnet-onglet="mes-rp"]');
  await q.click('[data-wm-rp-vue="attente"]');
  await q.waitForTimeout(300);
  const menus = await q.evaluate(() =>
    document.querySelectorAll("[data-wm-rp-attente] [data-wm-rp-menu]").length
  );
  await q.selectOption('[data-wm-rp-menu="996"]', "en-pause");
  await q.waitForTimeout(250);
  const ecrit = appels.find((a) => a.ou === "PATCH-rp");
  const vu = await q.evaluate(() => ({
    aMoi: document.querySelectorAll('[data-wm-rp-partie="a-moi"] [data-wm-rp-sujet]').length,
    plis: [...document.querySelectorAll("[data-wm-rp-pli]")].map((b) => b.textContent.trim()),
  }));
  dire(
    "POSER UN ÉTAT N'ÉCRIT QUE L'ÉTAT, ET LE RP PASSE DANS LE RESTE",
    menus === 2 && ecrit !== undefined && Object.keys(ecrit.corps).join() === "etat" &&
      ecrit.corps.etat === "en-pause" && vu.aMoi === 0 &&
      vu.plis.join() === "Prévu 1,En pause 1",
    JSON.stringify({ menus, corps: ecrit?.corps, ...vu }),
  );
  await q.close();
}

{
  //  ON N'AJOUTE QU'UNE CARTE « PRÉVUE » (0037), maintenant avec les
  //  gens qu'on attend, le lieu et une note (0173).
  const { q, appels } = await monter({ lesRp: RP });
  await q.click('[data-wm-carnet-onglet="mes-rp"]');
  await q.waitForTimeout(300);
  const fermeAuDepart = await q.evaluate(() =>
    document.querySelector("[data-wm-rp-ajout]")?.hidden
  );
  await q.click("[data-wm-rp-ajout-ouvrir]");
  await q.fill(
    "[data-wm-rp-neuf-adresse]",
    "https://mysteryinrhode.forumactif.com/t1450-le-pont",
  );
  await q.fill("[data-wm-rp-neuf-titre]", "Le pont");
  await q.fill("[data-wm-rp-neuf-avec]", "no");
  await q.waitForTimeout(500);
  await q.click('[data-wm-rp-neuf-membre="Noor Halim"]');
  await q.fill("[data-wm-rp-neuf-avec]", "Quelqu'un sans carnet");
  await q.press("[data-wm-rp-neuf-avec]", "Enter");
  await q.click('[data-wm-rp-neuf-lieu="34"]');
  await q.fill("[data-wm-rp-neuf-note]", "Après la tempête.");
  const lieux = await q.evaluate(() =>
    document.querySelectorAll("[data-wm-rp-neuf-lieu]").length
  );
  await q.click("[data-wm-rp-ajouter]");
  await q.waitForTimeout(400);
  const pose = appels.find((a) => a.ou === "POST-rp");
  const invites = appels.find((a) => a.ou === "POST-invite");
  const dit = await q.evaluate(() =>
    document.querySelector("[data-wm-rp-dit]")?.textContent?.trim()
  );
  dire(
    "UNE CARTE AJOUTÉE EST « PRÉVUE », AVEC SON SUJET, SON LIEU, SA NOTE ET SES GENS",
    fermeAuDepart === true && lieux === 26 && pose?.corps?.etat === "prevu" &&
      pose?.corps?.sujet_id === 1450 && pose?.corps?.titre === "Le pont" &&
      pose?.corps?.lieu_choisi === 34 && pose?.corps?.description === "Après la tempête." &&
      JSON.stringify(invites?.corps?.map((i) => i.pseudo)) ===
        JSON.stringify(["Noor Halim", "Quelqu'un sans carnet"]) &&
      /Ajouté/.test(dit ?? ""),
    JSON.stringify({ fermeAuDepart, lieux, corps: pose?.corps, invites: invites?.corps, dit }),
  );
  await q.close();
}

{
  //  UN TITRE SEUL FAIT UN RP DONT LE SUJET N'EXISTE PAS ENCORE : il va
  //  dans `rp_projet`, jamais dans `rp`, et il s'affiche dans les prévus.
  const { q, appels } = await monter({ lesRp: RP });
  await q.click('[data-wm-carnet-onglet="mes-rp"]');
  await q.click('[data-wm-rp-vue="attente"]');
  await q.waitForTimeout(300);
  await q.click("[data-wm-rp-ajout-ouvrir]");
  await q.click("[data-wm-rp-ajouter]");
  await q.waitForTimeout(150);
  const ditVide = await q.evaluate(() =>
    document.querySelector("[data-wm-rp-dit]")?.textContent?.trim()
  );
  await q.fill("[data-wm-rp-neuf-titre]", "Juste un titre");
  await q.click("[data-wm-rp-ajouter]");
  await q.waitForTimeout(300);
  const pose = appels.find((a) => a.ou === "POST-rp_projet");
  const vu = await q.evaluate(() => ({
    projet: document.querySelector('[data-wm-rp-projet="projet-neuf"] .wm-rp__rang-titre')
      ?.textContent?.trim(),
    pli: document.querySelector('[data-wm-rp-pli="prevu"]')?.textContent?.trim(),
  }));
  dire(
    "UN TITRE SEUL FAIT UN RP SANS SUJET, ET RIEN DU TOUT NE FAIT RIEN",
    /adresse du sujet, ou un titre/.test(ditVide ?? "") &&
      appels.filter((a) => a.ou === "POST-rp").length === 0 &&
      pose?.corps?.titre === "Juste un titre" && vu.projet === "Juste un titre" &&
      vu.pli === "Prévu 2",
    JSON.stringify({ ditVide, corps: pose?.corps, ...vu }),
  );
  await q.close();
}

{
  //  « RATTACHER » RELIE UN RP SANS SUJET À SON SUJET : une carte
  //  prévue naît avec le titre, la note, le lieu et les gens du projet,
  //  et le projet s'efface.
  const { q, appels } = await monter({
    lesRp: RP,
    lesProjets: [{
      id: "p-1",
      titre: "Sous la glace",
      lieu: 103,
      note: "Pas de combat.",
      avec: ["Noor Halim"],
    }],
  });
  await q.click('[data-wm-carnet-onglet="mes-rp"]');
  await q.click('[data-wm-rp-vue="attente"]');
  await q.waitForTimeout(300);
  await q.click('[data-wm-rp-pli="prevu"]');
  await q.click('[data-wm-rp-rattacher="p-1"]');
  await q.fill('[data-wm-rp-rattacher-adresse="p-1"]', "/t1500-sous-la-glace");
  await q.press('[data-wm-rp-rattacher-adresse="p-1"]', "Enter");
  await q.waitForTimeout(400);
  const pose = appels.find((a) => a.ou === "POST-rp");
  const efface = appels.find((a) => a.ou === "DELETE-rp_projet");
  const invites = appels.find((a) => a.ou === "POST-invite");
  dire(
    "« RATTACHER » FAIT UNE CARTE PRÉVUE DU PROJET, ET LE PROJET S'EFFACE",
    pose?.corps?.sujet_id === 1500 && pose?.corps?.titre === "Sous la glace" &&
      pose?.corps?.description === "Pas de combat." && pose?.corps?.lieu_choisi === 103 &&
      invites?.corps?.[0]?.pseudo === "Noor Halim" && /p-1/.test(efface?.ou_quoi ?? ""),
    JSON.stringify({ corps: pose?.corps, efface: efface?.ou_quoi, invites: invites?.corps }),
  );
  await q.close();
}

{
  //  TOUT RP SE RETIRE, et plus seulement les prévus (0066) — dans les
  //  deux vues.
  const { q } = await monter({ lesRp: RP });
  await q.click('[data-wm-carnet-onglet="mes-rp"]');
  await q.click('[data-wm-rp-vue="attente"]');
  await q.click('[data-wm-rp-pli="prevu"]');
  await q.waitForTimeout(300);
  const boutons = await q.evaluate(() =>
    [...document.querySelectorAll("[data-wm-rp-attente] [data-wm-rp-sujet]")].map((e) => ({
      sujet: e.getAttribute("data-wm-rp-sujet"),
      retirable: e.querySelector("[data-wm-rp-retirer]") !== null,
    }))
  );
  dire(
    "TOUT RP SE RETIRE, et plus seulement les prévus",
    boutons.length === 3 && boutons.every((b) => b.retirable),
    JSON.stringify(boutons),
  );
  await q.close();
}

{
  //  LE TABLEAU, REDESSINÉ : six colonnes, une colonne vide repliée en
  //  bande, la photo du lieu sur la carte, « à toi » quand c'est à toi.
  const { q } = await monter({ lesRp: RP });
  await q.click('[data-wm-carnet-onglet="mes-rp"]');
  await q.click('[data-wm-rp-vue="tableau"]');
  await q.waitForTimeout(300);
  const vu = await q.evaluate(() => ({
    colonnes: [...document.querySelectorAll("[data-wm-rp-renommer]")]
      .map((e) => e.textContent.trim()),
    comptes: [...document.querySelectorAll(".wm-rp__colonne-tete span:last-child")]
      .map((e) => e.textContent.trim()),
    vides: [...document.querySelectorAll(".wm-rp__colonne--vide")]
      .map((e) => e.getAttribute("data-wm-rp-colonne")),
    attenteCachee: document.querySelector("[data-wm-rp-attente]")?.hidden,
    cartes: document.querySelectorAll(".wm-rp__carte").length,
    photo: document.querySelector('[data-wm-rp-carte="996"] .wm-rp__carte-photo')
      ?.style.backgroundImage ?? "",
    aToi: document.querySelector('[data-wm-rp-carte="996"] .wm-rp__tour')?.textContent?.trim(),
    prevuEnPointilles: document.querySelector('[data-wm-rp-carte="1200"]')
      ?.classList.contains("wm-rp__carte--prevu"),
    largeurVide: Math.round(
      document.querySelector('[data-wm-rp-colonne="solo"]')
        ?.getBoundingClientRect().width ?? 0,
    ),
  }));
  dire(
    "LE TABLEAU A SIX COLONNES, LES VIDES EN BANDE, LA PHOTO DU LIEU ET « À RÉPONDRE »",
    vu.colonnes.join() === "prévu,en cours,solo,en pause,abandonné,clôturé" &&
      vu.comptes.join() === "1,2,0,0,0,0" &&
      vu.vides.join() === "solo,en-pause,abandonne,cloture" &&
      vu.attenteCachee === true && vu.cartes === 3 &&
      /montagnes-embrumees\.jpg/.test(vu.photo) &&
      vu.aToi === "À répondre" && vu.prevuEnPointilles === true && vu.largeurVide <= 70,
    JSON.stringify(vu),
  );

  const enTableau = await q.evaluate(() =>
    document.querySelector("details.wm-rp__colonnes")?.hidden
  );
  dire("LE PANNEAU DES COLONNES EST LÀ DANS LE TABLEAU", enTableau === false, enTableau);

  await q.evaluate(() => {
    document.querySelector("details.wm-rp__colonnes").open = true;
  });
  await q.click('[data-wm-rp-vue="attente"]');
  await q.waitForTimeout(200);
  const ailleurs = await q.evaluate(() => {
    const d = document.querySelector("details.wm-rp__colonnes");
    return { cache: d?.hidden, ouvert: d?.open };
  });
  dire(
    "ET IL DISPARAÎT, REFERMÉ, QUAND ON QUITTE LE TABLEAU",
    ailleurs.cache === true && ailleurs.ouvert === false,
    JSON.stringify(ailleurs),
  );

  await q.click('[data-wm-rp-vue="tableau"]');
  await q.waitForTimeout(200);
  const auRetour = await q.evaluate(() =>
    document.querySelector("details.wm-rp__colonnes")?.hidden
  );
  dire("ET IL REVIENT AVEC LE TABLEAU", auRetour === false, auRetour);

  const bouton = await q.evaluate(() => {
    const b = [...document.querySelectorAll(".wm-carnet__bouton")]
      .find((e) => e.getBoundingClientRect().height > 0);
    if (b === undefined) return null;
    const cs = getComputedStyle(b);
    const lum = (c) => {
      const [r, v, bl] = c.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number).map((x) => {
        x /= 255;
        return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
      });
      return 0.2126 * r + 0.7152 * v + 0.0722 * bl;
    };
    const [a, c] = [lum(cs.color), lum(cs.backgroundColor)];
    return {
      hauteur: Math.round(b.getBoundingClientRect().height),
      rayon: cs.borderTopLeftRadius,
      fond: cs.backgroundColor,
      contraste: Math.round(100 * ((Math.max(a, c) + 0.05) / (Math.min(a, c) + 0.05))) / 100,
    };
  });
  dire(
    `« + UN RP » N'EST PAS LE BOUTON DU NAVIGATEUR (contraste ${bouton?.contraste})`,
    bouton !== null && bouton.hauteur >= 32 && bouton.rayon !== "0px" &&
      bouton.fond !== "rgb(239, 239, 239)" && bouton.contraste >= 4.5,
    JSON.stringify(bouton),
  );
  await q.close();
}

{
  const { q, appels } = await monter({ lesRp: RP });
  await q.click('[data-wm-carnet-onglet="mes-rp"]');
  await q.click('[data-wm-rp-vue="tableau"]');
  await q.waitForTimeout(300);
  await q.evaluate(() => {
    const carte = document.querySelector('[data-wm-rp-carte="996"]');
    const cible = document.querySelector('[data-wm-rp-colonne="en-pause"]');
    const dt = new DataTransfer();
    carte.dispatchEvent(new DragEvent("dragstart", { dataTransfer: dt, bubbles: true }));
    cible.dispatchEvent(new DragEvent("dragover", { dataTransfer: dt, bubbles: true }));
    cible.dispatchEvent(new DragEvent("drop", { dataTransfer: dt, bubbles: true }));
  });
  await q.waitForTimeout(300);
  const ecrit = appels.find((a) => a.ou === "PATCH-rp");
  const comptes = await q.evaluate(() =>
    [...document.querySelectorAll(".wm-rp__colonne-tete span:last-child")]
      .map((e) => e.textContent.trim())
  );
  dire(
    "DÉPOSER UNE CARTE DANS UNE COLONNE ÉCRIT SON ÉTAT — même une colonne repliée",
    ecrit?.corps?.etat === "en-pause" &&
      decodeURIComponent(ecrit?.ou_quoi ?? "").includes("996") &&
      comptes.join() === "1,1,0,1,0,0",
    JSON.stringify({ corps: ecrit?.corps, comptes }),
  );
  await q.close();
}

{
  const { q, appels } = await monter({ lesRp: RP });
  await q.click('[data-wm-carnet-onglet="mes-rp"]');
  await q.click('[data-wm-rp-vue="tableau"]');
  await q.waitForTimeout(300);
  await q.evaluate(() => {
    const carte = document.querySelector('[data-wm-rp-carte="996"]');
    const cible = document.querySelector('[data-wm-rp-colonne="en-cours"]');
    const dt = new DataTransfer();
    carte.dispatchEvent(new DragEvent("dragstart", { dataTransfer: dt, bubbles: true }));
    cible.dispatchEvent(new DragEvent("drop", { dataTransfer: dt, bubbles: true }));
  });
  await q.waitForTimeout(250);
  dire(
    "LÂCHER UNE CARTE OÙ ON L'A PRISE N'ÉCRIT RIEN",
    appels.filter((a) => a.ou === "PATCH-rp").length === 0,
    JSON.stringify({ patchs: appels.filter((a) => a.ou === "PATCH-rp").length }),
  );
  await q.close();
}

{
  //  LA VUE CHOISIE SE RETIENT d'une visite à l'autre, et « Ton jeu »
  //  dit ce que la base sait compter.
  const { q } = await monter({
    lesRp: [...RP, {
      sujet_id: 880,
      titre: "Celui qui est fini",
      forum_id: 34,
      forum_nom: "Montagnes Embrumées",
      reponses: 12,
      dernier_le: "2026-09-01T10:00:00Z",
      dernier_auteur: "Murphy",
      dernier_message: 15000,
      extrait: "",
      etat: "cloture",
      ordre: 0,
    }],
    lesCompagnons: [
      { sujet_id: 996, pseudo: "Murphy" },
      { sujet_id: 880, pseudo: "Murphy" },
      { sujet_id: 880, pseudo: "Arceus" },
      { sujet_id: 977, pseudo: "Salomé" },
    ],
    lesVisages: [{ pseudo: "Murphy", avatar: "https://exemple.test/murphy.png" }],
  });
  await q.click('[data-wm-carnet-onglet="mes-rp"]');
  await q.click('[data-wm-rp-vue="attente"]');
  await q.waitForTimeout(500);
  const vu = await q.evaluate(() => {
    const t = (c) => document.querySelector(`[data-wm-rp-tuile="${c}"]`)?.textContent?.trim();
    return {
      clotures: t("clotures"),
      partenaires: t("partenaires"),
      partenaire: t("partenaire"),
      lieu: t("lieu"),
      plusLong: t("plus-long"),
      avatar: document.querySelector('[data-wm-rp-partie="a-moi"] .wm-rp__visage img')
        ?.getAttribute("src"),
    };
  });
  dire(
    "« TON JEU » COMPTE CE QUE LA BASE SAIT, ET ARCEUS N'EST PAS UN PARTENAIRE",
    vu.clotures === "1RP clôturé" && vu.partenaires === "2partenaires différents" &&
      /^Murphyton partenaire le plus fréquent · 2 RP$/.test(vu.partenaire ?? "") &&
      /^Montagnes Embruméeston lieu le plus joué · 2 RP$/.test(vu.lieu ?? "") &&
      /^12réponses dans ton plus long RP/.test(vu.plusLong ?? "") &&
      vu.avatar === "https://exemple.test/murphy.png",
    JSON.stringify(vu),
  );
  await q.close();
}

// ── 2 · la session ouvre le carnet ──────────────────────────────────

{
  //  LA VISITE SUIVANTE : le laissez-passer est rangé, la page s'ouvre
  //  sans rien demander. C'est le « une seule fois » tenu.
  const { q, appels, jetonsVus } = await monter();
  const vu = await q.evaluate(() => ({
    etat: document.querySelector(".wm-carnet")?.getAttribute("data-wm-etat") ?? null,
    nom: document.querySelector("[data-wm-carnet-nom]")?.textContent?.trim() ?? "",
    lierCache: document.querySelector("[data-wm-carnet-lier]")?.hidden === true,
  }));
  const carnet = appels.find((a) => a.ou === "carnet");
  dire(
    "AVEC UNE SESSION, LE CARNET S'OUVRE SANS RIEN DEMANDER",
    vu.etat === "pret" && vu.nom === "Eliott Vanner" && vu.lierCache &&
      appels.filter((a) => a.ou === "lier").length === 0 &&
      carnet?.corps?.p?.forumUserId === MEMBRE.id,
    JSON.stringify({ ...vu, carnet }),
  );
  //  LE JETON PART DANS L'EN-TÊTE, et c'est lui qui fait voir
  //  `authenticated` à PostgreSQL : sans ça la base nous prendrait pour
  //  un visiteur et `auth_courant()` rendrait null.
  dire(
    "et c'est le jeton du joueur qui part, pas la clé publiable",
    jetonsVus.length === 1 && jetonsVus[0] === JETON,
    JSON.stringify(jetonsVus),
  );
  await q.close();
}

{
  //  LE JETON PÉRIMÉ SE REMPLACE TOUT SEUL. C'est la visite du
  //  lendemain : un jeton vaut une heure, et la personne ne doit pas se
  //  relier pour autant.
  const { q, appels } = await monter({ laissez: "perime" });
  const vu = await q.evaluate(() => ({
    etat: document.querySelector(".wm-carnet")?.getAttribute("data-wm-etat") ?? null,
    garde: JSON.parse(localStorage.getItem("wm.carnet.laissez") ?? "null")?.jeton ?? null,
  }));
  const carnet = appels.find((a) => a.ou === "carnet");
  dire(
    "UN JETON PÉRIMÉ SE RAFRAÎCHIT SANS RIEN DEMANDER",
    vu.etat === "pret" && vu.garde === JETON_NEUF &&
      appels.some((a) => a.ou === "token") && carnet?.jeton === JETON_NEUF,
    JSON.stringify({ ...vu, carnet }),
  );
  await q.close();
}

{
  //  ET UN RAFRAÎCHISSEMENT REFUSÉ RENVOIE À LA LIAISON, en effaçant le
  //  laissez-passer mort : le garder ferait réessayer en boucle.
  const { q } = await monter({ laissez: "perime", rafraichissement: "refus" });
  const vu = await q.evaluate(() => ({
    lierOuvert: document.querySelector("[data-wm-carnet-lier]")?.hidden === false,
    garde: localStorage.getItem("wm.carnet.laissez"),
  }));
  dire(
    "un rafraîchissement refusé efface le laissez-passer et repropose la liaison",
    vu.lierOuvert && vu.garde === null,
    JSON.stringify(vu),
  );
  await q.close();
}

{
  //  UN PERSONNAGE QUI N'EST PAS DERRIÈRE CETTE CONNEXION.
  //
  //  ── LE GESTE QUI RÉPARE N'EST PAS CELUI QU'ON CROYAIT ───────────
  //
  //  Ce commentaire disait : « le geste qui répare est le même : se
  //  relier avec la bonne adresse ». C'était faux, et le message le
  //  répétait au joueur.
  //
  //  La liaison compare l'adresse de la session à `joueur.courriel`,
  //  que LE STAFF renseigne à la validation (0029). Et jusqu'à la 0041,
  //  `valider_le_personnage` ne l'écrivait pas du tout — la fonction
  //  datait d'avant la colonne. Aucune adresse que le joueur essaie ne
  //  pouvait donc aboutir.
  //
  //  Trouvé le 16 novembre par une joueuse qui a tenté deux adresses,
  //  soupçonné ses alias, fouillé ses spams et conclu « il doit me
  //  manquer une étape ». Elle n'en avait aucune.
  const { q } = await monter({ reponse: null });
  const vu = await q.evaluate(() => ({
    lierOuvert: document.querySelector("[data-wm-carnet-lier]")?.hidden === false,
    dit: document.querySelector("[data-wm-carnet-lier-dit]")?.textContent?.trim() ?? "",
  }));
  dire(
    "UN PERSONNAGE HORS DE CETTE CONNEXION LE DIT, NOMME LE COMPTE, ET RENVOIE AU STAFF",
    vu.lierOuvert && vu.dit.includes("Eliott Vanner") &&
      /staff/i.test(vu.dit) &&
      //  ET IL N'ENVOIE PLUS CHERCHER UNE AUTRE ADRESSE : c'est la
      //  piste qui a coûté trois jours à une joueuse.
      !/autre adresse/i.test(vu.dit),
    JSON.stringify(vu),
  );
  await q.close();
}

{
  //  PAS ENCORE VALIDÉE : C'EST TOUT, ET LA PAGE LE DIT.
  //
  //  « Je ne sais pas si c'est parce que je ne suis pas encore
  //  validée… si c'est une question de permissions, peut-être que ça
  //  pourrait être bien de préciser dans le message » — 30 décembre,
  //  une joueuse qui avait bien reçu son lien. La page lui parlait
  //  d'adresse à corriger. Elle demande maintenant à la base où en est
  //  le compte (0206), avec le numéro du compte Forumactif.
  const { q, appels } = await monter({ reponse: null, validation: "en-attente" });
  const vu = await q.evaluate(() => ({
    lierOuvert: document.querySelector("[data-wm-carnet-lier]")?.hidden === false,
    dit: document.querySelector("[data-wm-carnet-lier-dit]")?.textContent?.trim() ?? "",
  }));
  const demande = appels.find((a) => a.ou === "validation");
  dire(
    "PAS ENCORE VALIDÉE : la page le dit, sans envoyer corriger une adresse",
    vu.lierOuvert && vu.dit.startsWith("Ta présentation n'est pas encore validée") &&
      !/n'est pas enregistré/.test(vu.dit) &&
      typeof demande?.corps?.p?.forumUserId === "number",
    JSON.stringify({ vu, demande }),
  );
  await q.close();
}

{
  //  UN INVITÉ DU FORUM N'EST PAS UN PROBLÈME DE LIAISON. Il n'a rien à
  //  lier : il a à se connecter au forum, et c'est tout autre chose.
  //
  //  LE MESSAGE A CHANGÉ DE PLACE le 19 novembre : il vivait sur la
  //  ligne de souci, en terre brûlée, qui est le canal des pannes.
  //  Il tient maintenant dans l'encadré, en titre et en phrase — et
  //  la ligne de souci se tait. Le test suit la phrase, pas le canal.
  const { q, appels } = await monter({ compte: "invite" });
  const vu = await q.evaluate(() => ({
    dit: document.querySelector("[data-wm-carnet-connexion]")?.textContent?.trim() ?? "",
    connexionOuverte: document.querySelector("[data-wm-carnet-connexion]")?.hidden === false,
    lierCache: document.querySelector("[data-wm-carnet-lier]")?.hidden === true,
  }));
  dire(
    "UN INVITÉ S'ENTEND DIRE DE SE CONNECTER AU FORUM, PAS DE SE LIER",
    /connecte-toi/i.test(vu.dit) && vu.connexionOuverte && vu.lierCache &&
      appels.length === 0,
    JSON.stringify({ ...vu, dit: vu.dit.slice(0, 40), appels: appels.length }),
  );
  await q.close();
}

{
  //  UN COMPTE DU JEU N'A PAS DE CARNET (28 décembre). Connectée sur le
  //  Maître du Jeu, on voyait la liaison et rien ne pouvait aboutir.
  //  Le carnet le dit, nomme le compte, et n'appelle pas le serveur.
  for (const compte of [{ id: 3, pseudo: "Maître du Jeu" }, { id: 1, pseudo: "Arceus" }]) {
    const { q, appels } = await monter({ compte });
    const vu = await q.evaluate(() => ({
      ouvert: document.querySelector("[data-wm-carnet-compte-du-jeu]")?.hidden === false,
      dit: document.querySelector("[data-wm-carnet-compte-du-jeu-dit]")?.textContent ?? "",
      lierCache: document.querySelector("[data-wm-carnet-lier]")?.hidden === true,
      connexionCachee: document.querySelector("[data-wm-carnet-connexion]")?.hidden === true,
    }));
    dire(
      `LE COMPTE ${compte.pseudo.toUpperCase()} DIT QU'IL N'A PAS DE CARNET, SANS PROPOSER LA LIAISON`,
      vu.ouvert && vu.dit.includes(`« ${compte.pseudo} »`) && /déconnecte-toi/i.test(vu.dit) &&
        vu.lierCache && vu.connexionCachee && appels.length === 0,
      JSON.stringify({ ...vu, dit: vu.dit.slice(0, 60), appels: appels.length }),
    );
    await q.close();
  }
}

{
  //  LE FORUM MUET NE DOIT PAS DIRE « CONNECTE-TOI » : envoyer se
  //  connecter quelqu'un qui l'est déjà, c'est lui faire chercher une
  //  faute qui n'est pas la sienne.
  const { q, appels } = await monter({ forumMuet: true });
  const vu = await q.evaluate(() =>
    document.querySelector("[data-wm-carnet-souci]")?.textContent?.trim() ?? ""
  );
  dire(
    "le forum muet se dit autrement qu'un invité",
    vu.length > 20 && !/connecte-toi/i.test(vu) && appels.length === 0,
    JSON.stringify({ souci: vu }),
  );
  await q.close();
}

// ── 3 · le carnet ouvert ────────────────────────────────────────────

const { q: p, appels } = await monter();

{
  const vu = await p.evaluate(() => ({
    etat: document.querySelector(".wm-carnet")?.getAttribute("data-wm-etat") ?? null,
    nom: document.querySelector("[data-wm-carnet-nom]")?.textContent?.trim() ?? "",
    barre: document.querySelector("[data-wm-carnet-etat]")?.textContent?.trim() ?? "",
    actif: document.querySelector("[aria-current='page']")?.textContent?.trim() ?? null,
  }));
  //  L'EMBLÈME DE NATURE A QUITTÉ LA BARRE. « Pourquoi dans la barre
  //  latérale, tu affiches encore la photo du groupe ? » — 1er
  //  décembre. Il y était pour une bonne raison, qui a cessé d'être
  //  vraie : c'était la seule image qu'on pouvait poser, faute
  //  d'avatar. Le contrôle qui vérifiait sa présence vérifie
  //  maintenant son absence — et le groupe est dans le sous-titre, un
  //  peu plus bas.
  const vuEmbleme = await p.evaluate(() => ({
    marqueurs: document.querySelectorAll("[data-wm-carnet-embleme]").length,
    imagesDeGroupe: [...document.querySelectorAll(".wm-carnet__barre img")]
      .filter((i) => /\/assets\/groupes\//.test(i.getAttribute("src") ?? "")).length,
  }));
  dire(
    "la barre n'a plus d'emblème de nature, ni son image",
    vuEmbleme.marqueurs === 0 && vuEmbleme.imagesDeGroupe === 0,
    JSON.stringify(vuEmbleme),
  );

  //  « Affiche "mon jeu" comme premier onglet. On pourrait l'appeler
  //  Dashboard. » — 3 décembre. La CLEF n'a pas changé — `#mon-jeu`
  //  est dans le registre des collages et dans les liens que les gens
  //  se sont envoyés —, le mot de la barre, oui.
  dire(
    "le carnet s'ouvre d'un appel, plus Mon coin et l'avancement, sur le Dashboard",
    vu.etat === "pret" && vu.nom === "Eliott Vanner" && vu.actif === "Dashboard" &&
      vu.barre.includes("1 240") && appels.length === 3 &&
      appels.slice(1).map((a) => a.ou).sort().join() === "mon_avancement,mon_coin" &&
      appels[0]?.corps?.p?.forumUserId === MEMBRE.id,
    JSON.stringify({ ...vu, appels: appels.length }),
  );
}

/*  ── « À FAIRE » (27 décembre) ─────────────────────────────────────

    Les réponses reçues, puis ce que l'équipe demande : SANS UN APPEL DE
    PLUS, tout vient de `carnet()`.  */
{
  const lire = () =>
    p.evaluate(() => ({
      visible: document.querySelector("[data-wm-dash-attend]")?.hidden === false,
      dit: document.querySelector("[data-wm-dash-attend-dit]")?.textContent ?? "",
      lignes: [...document.querySelectorAll(".wm-dash__chose")].map((li) => ({
        quoi: li.getAttribute("data-wm-dash-quoi"),
        titre: li.querySelector(".wm-dash__chose-titre")?.textContent ?? "",
        geste: li.querySelector("a")?.textContent ?? "",
        vers: li.querySelector("a")?.getAttribute("href") ?? "",
      })),
      pastilles: [...document.querySelectorAll(".wm-dash__pastille")].map((e) =>
        `${e.closest("a").getAttribute("data-wm-carnet-onglet")}=${e.textContent}`
      ),
      range: localStorage.getItem("wm.notifs.ecartees") ?? "",
    }));
  const vu = await lire();
  dire(
    "« À FAIRE » ANNONCE LES DEUX RÉPONSES, la plus récente en haut, et la barre les compte",
    vu.visible && vu.lignes[0]?.quoi === "fiche" && vu.lignes[0]?.geste === "Lire" &&
      vu.lignes[0]?.titre === "Les liens d'Eliott" && vu.lignes[1]?.quoi === "rp" &&
      vu.lignes[1]?.geste === "Répondre" && vu.lignes[1]?.titre === "La brume ne lève pas" &&
      vu.pastilles.join() === "mes-rp=1,mes-liens=1" &&
      vu.dit === `${vu.lignes.length} choses t'attendent`,
    JSON.stringify(vu),
  );
  dire(
    "et celui où c'est moi qui ai écrit en dernier n'y est pas",
    vu.lignes.every((l) => !l.titre.includes("en dernier")),
    JSON.stringify(vu.lignes.map((l) => l.titre)),
  );
  dire(
    "chaque réponse mène au message, pas au sujet",
    vu.lignes.slice(0, 2).every((l) => /#\d+$/.test(l.vers)),
    JSON.stringify(vu.lignes.map((l) => l.vers)),
  );
  await p.click(".wm-dash__chose:first-child .wm-dash__croix");
  await p.waitForTimeout(80);
  const apres = await lire();
  dire(
    "la croix range une seule ligne, sa pastille avec, et s'en souvient",
    apres.lignes.length === vu.lignes.length - 1 && apres.pastilles.join() === "mes-rp=1" &&
      apres.range === "t1099#15910",
    JSON.stringify(apres),
  );
}

{
  //  LE CŒUR DE LA NOTE 371:707. On visite les huit onglets et on
  //  recompte les appels.
  //
  //  DEUX ONGLETS DEMANDENT QUELQUE CHOSE À LEUR PREMIÈRE OUVERTURE, et
  //  seulement à la première :
  //
  //  · Écrire, trois requêtes — les brouillons, parce que trois textes
  //    de RP n'ont rien à faire dans l'appel du carnet de quelqu'un qui
  //    vient regarder son équipe, les chiffres d'écriture (0092), et la
  //    liste de ses RP pour le menu « Répondre à un RP » (0093) : deux
  //    colonnes et vingt lignes, pas le tableau entier ;
  //  · Mon histoire, quatre — ses quatre tables, lancées ENSEMBLE, donc
  //    un seul aller-retour dans le temps de la personne ;
  //  · Mes liens, deux — la liste, et l'état de la fiche publiée ;
  //  · Mes RP, une — le tableau que la relève a rempli.
  //
  //  Le second passage ne demande plus rien, et c'est ce que la seconde
  //  visite mesure ici.
  const avant = appels.length;
  for (
    const clef of [
      "mon-sac",
      "mon-pokedex",
      "mes-rp",
      "ecrire",
      "mes-liens",
      "mes-boites",
      "mes-medailles",
      "mon-jeu",
    ]
  ) {
    await p.click(`[data-wm-carnet-onglet='${clef}']`);
    await p.waitForTimeout(60);
  }
  const apresLePremierTour = appels.length;
  //  Second tour : plus rien ne doit partir, Écrire compris.
  for (
    const clef of [
      "ecrire",
      "mes-liens",
      "mes-rp",
      "mon-sac",
      "ecrire",
      "mes-liens",
      "mes-rp",
      "mes-medailles",
      "mon-jeu",
    ]
  ) {
    await p.click(`[data-wm-carnet-onglet='${clef}']`);
    await p.waitForTimeout(60);
  }
  const vu = await p.evaluate(() => ({
    visibles: [...document.querySelectorAll("[data-wm-carnet-page]")]
      .filter((s) => !s.hidden).map((s) => s.getAttribute("data-wm-carnet-page")),
    adresse: location.hash,
  }));
  dire(
    "changer d'onglet ne demande RIEN, sauf la première ouverture des quatre onglets qui écrivent",
    //  SEIZE DEPUIS LE 3 DÉCEMBRE : la fusion de « Mon histoire » dans
    //  « Ma fiche de liens » n'ajoute rien — ce sont les mêmes quatre
    //  lectures, sur un autre onglet —, mais l'ordre des blocs en
    //  demande TROIS : la liste, les blocs d'origine quand elle est
    //  vide, et la liste à nouveau. Les deux dernières ne partent que
    //  sur une fiche jamais rangée, c'est-à-dire une seule fois dans
    //  la vie d'un carnet.
    //
    //  TREIZE, ET PLUS DOUZE : « Mes RP » demande aussi `rp_participant`
    //  — avec qui on écrit —, `rp_colonne` — le nom et la visibilité de
    //  ses colonnes — et, depuis le 23 novembre, `rp_invite` : les gens
    //  qu'on attend. Trois requêtes de plus, UNE SEULE FOIS chacune :
    //  c'est exactement la garantie que ce test porte, et elle tient.
    //
    //  LE CHIFFRE MONTE À CHAQUE LECTURE AJOUTÉE, et c'est voulu — ce
    //  TRENTE DEPUIS LA 0177 : « Gestion des liens » lit l'avatar de
    //  chaque lien (`avatars_de_mes_liens`), une fois.
    //  qu'il tient, c'est qu'aucune ne reparte au second clic.
    //
    //  DIX-SEPT DEPUIS LE 22 DÉCEMBRE : « Mes boîtes » lit `mes_oeufs` à
    //  sa première ouverture.
    //
    //  VINGT ET UN DEPUIS LE 24 DÉCEMBRE (0158) : « Ma fiche de liens »
    //  lit sa forme et son aperçu, et la chronologie lit les RP rattachés
    //  aux moments avec la liste des RP à proposer. Quatre lectures, à la
    //  première ouverture seulement.
    //  VINGT-SIX DEPUIS LE 26 DÉCEMBRE (0168) : la lecture du journal,
    //  le bloc du journal posé sur une fiche qui n'en a pas — et la liste
    //  relue —, et les champs de la présentation posés sur une fiche sans
    //  champ. Les trois derniers une fois dans la vie d'une fiche.
    //  VINGT-HUIT DEPUIS LE 26 DÉCEMBRE AU SOIR (0173) : « Mes RP » lit
    //  aussi ses RP sans sujet (`rp_projet`) et ses brouillons, pour le
    //  bouton « Mon brouillon ». Deux lectures, à la première ouverture.
    //  VINGT-NEUF (0174) : « Gestion des liens » lit l'ordre de ses
    //  catégories avec ses liens. Une lecture, à la première ouverture.
    //  TRENTE ET UN (0192) : le chat d'Écrire lit le salon quand on le
    //  voit pour la première fois. Ensuite il relit toutes les six
    //  secondes, SEULEMENT tant qu'il est à l'écran — ce tour ne reste
    //  pas assez longtemps sur Écrire pour qu'une relecture parte.
    //  TRENTE-DEUX (0200) : le Pokédex lit les formes eues à sa première
    //  ouverture, et seulement à la première.
    apresLePremierTour === avant + 32 && appels.length === apresLePremierTour &&
      vu.visibles.length === 1 && vu.visibles[0] === "mon-jeu" &&
      vu.adresse === "#mon-jeu",
    JSON.stringify({ ...vu, appelsEnPlus: appels.length - avant }),
  );
}

{
  const vu = await p.evaluate(() => {
    const cases = [...document.querySelectorAll("[data-wm-carnet-equipe] .wm-dash__pkmn")];
    return {
      places: cases.length,
      libres: cases.filter((c) => c.classList.contains("wm-dash__pkmn--libre")).length,
      noms: cases.map((c) => c.querySelector(".wm-dash__pkmn-nom")?.textContent ?? ""),
      jauges: cases.map((c) => c.querySelector(".wm-dash__jauge") !== null),
      etat: cases[1]?.querySelector(".wm-dash__pkmn-etat")?.textContent ?? "",
      pension: document.querySelector("[data-wm-dash-pension]")?.textContent ?? "",
      rangees: new Set(cases.map((c) => Math.round(c.getBoundingClientRect().top))).size,
    };
  });
  dire(
    "l'équipe tient en une ligne de six, le pokémon en boîte n'y est pas, celui en pension garde la sienne",
    vu.places === 6 && vu.libres === 3 && vu.rangees === 1 && vu.noms[0] === "Onix" &&
      vu.noms[1] === "Pika" && vu.noms[3] === "Carapuce" && !vu.noms.includes("EnBoite") &&
      vu.jauges[0] && !vu.jauges[1] && vu.etat === "En pension" &&
      /^Pika est en pension\./.test(vu.pension),
    JSON.stringify(vu),
  );
}

{
  const vu = await p.evaluate(() => {
    const b = [...document.querySelectorAll("[data-wm-dash-badge]")];
    return {
      ordre: b.map((e) => e.querySelector("b").textContent).join(" "),
      gagnes: b.filter((e) => !e.classList.contains("wm-dash__badge--agagner")).length,
      compte: document.querySelector("[data-wm-carnet-badges-compte]")?.textContent ?? "",
      prochaine: document.querySelector("[data-wm-dash-defi] h2")?.textContent ?? "",
      vers: document.querySelector("[data-wm-dash-defi] a")?.getAttribute("href") ?? "",
      images: b.every((e) => e.querySelector("img")?.naturalWidth > 0),
    };
  });
  dire(
    "LES ONZE BADGES ENSEMBLE, dans l'ordre des niveaux, et la prochaine arène",
    vu.ordre ===
        "Eau Feu Targare Plante Roche Acier Phenacit Rhode Vol Ténèbres Titanite" &&
      vu.gagnes === 3 && vu.compte === "3 / 11" && vu.prochaine === "Arène Eau" &&
      /^\/f\d+-arene-eau$/.test(vu.vers) && vu.images,
    JSON.stringify(vu),
  );
}

{
  const vu = await p.evaluate(() => ({
    medailles: document.querySelector("[data-wm-dash-medailles]")?.textContent ?? "",
    dex: document.querySelector("[data-wm-dash-dex]")?.textContent ?? "",
    stats: [...document.querySelectorAll(".wm-dash__stat")].map((e) => e.textContent),
  }));
  dire(
    "LES SEIZE CHIFFRES DE LA TRAINER CARD, et le compte des médailles",
    vu.medailles === "9 / 110" && new RegExp(`^\\d+ \\/ ${AU_DEX}$`).test(vu.dex) &&
      vu.stats.length === 16 &&
      vu.stats.includes("zones visitées5 / 17"),
    JSON.stringify(vu),
  );
}

/*  ── LE DERNIER JET N'EST PLUS AFFICHÉ ─────────────────────────────

    « Retire ceci : Le dernier jet » — 1er décembre. Le contrôle qui
    vérifiait son code en chasse fixe est remplacé par celui-ci : le
    bloc ne doit plus être dans la page DU TOUT, pas seulement caché.
    Un `hidden` laissé là reviendrait au premier jet enregistré.

    LA DONNÉE, ELLE, EST TOUJOURS LÀ : `CARNET.dernierJet` n'a pas
    bougé, et c'est voulu — on retire l'affichage, pas la preuve.  */
{
  const vu = await p.evaluate(() => ({
    bloc: document.querySelectorAll("[data-wm-carnet-jet-bloc]").length,
    liste: document.querySelectorAll("[data-wm-carnet-jet]").length,
    motDansLaPage: /Le dernier jet/.test(document.body.textContent),
  }));
  dire(
    "le dernier jet a quitté la page, bloc et titre compris",
    vu.bloc === 0 && vu.liste === 0 && vu.motDansLaPage === false,
    JSON.stringify(vu),
  );
}

/*  ── LE PORTRAIT, SON ANNEAU, ET SON GROUPE EN CAPITALES ───────────

    « Affichage : en rond, avec un contour beige et un padding entre le
    rond de l'avatar et le contour. Sous son nom, en sous-titre
    majuscule : son groupe. » — 1er décembre.

    ON MESURE LES QUATRE CHOSES SÉPARÉMENT, parce que trois d'entre
    elles peuvent tomber sans que la quatrième bronche : l'adresse
    (la 0084 est-elle lue ?), le rond, l'écart au contour, et le nom du
    groupe plutôt que sa clé.  */
{
  await p.click("[data-wm-carnet-onglet='mon-jeu']");
  await p.waitForTimeout(80);
  const vu = await p.evaluate(() => {
    const page = document.querySelector("[data-wm-carnet-page='mon-jeu']");
    const cadre = page?.querySelector("[data-wm-carnet-portrait]") ?? null;
    const img = cadre?.querySelector("img") ?? null;
    const groupe = page?.querySelector("[data-wm-carnet-jeu-groupe]") ?? null;
    const c = cadre === null ? null : getComputedStyle(cadre);
    const i = img === null ? null : getComputedStyle(img);
    const dres = page?.querySelector(".wm-dash__qui") ?? null;
    const nom = page?.querySelector("[data-wm-carnet-jeu-nom]") ?? null;
    return {
      src: img?.getAttribute("src") ?? "",
      chargee: img === null ? 0 : img.naturalWidth,
      rond: i?.borderTopLeftRadius ?? "",
      bord: c?.borderTopWidth ?? "",
      ecart: c?.paddingTop ?? "",
      groupe: groupe?.textContent?.trim() ?? "",
      capitales: groupe === null ? "" : getComputedStyle(groupe).textTransform,
      //  L'AVATAR EST À GAUCHE DU NOM, et c'est une mesure, pas une
      //  classe : `flex-direction: row-reverse` passerait un contrôle
      //  qui ne regarderait que le balisage.
      aGauche: cadre === null || nom === null
        ? false
        : cadre.getBoundingClientRect().right <= nom.getBoundingClientRect().left + 1,
      enLigne: dres === null ? "" : getComputedStyle(dres).flexDirection,
    };
  });
  dire(
    "le portrait est rond, à gauche du nom, et le groupe est écrit en entier",
    vu.chargee > 0 && vu.src.endsWith("359.png") && /50%/.test(vu.rond) &&
      vu.groupe === "Hardi" && vu.capitales === "uppercase" &&
      vu.aGauche && vu.enLigne === "row",
    JSON.stringify(vu),
  );
}

/*  ── ET LE SPRITE DE « MON JEU » RESPIRE AUSSI ─────────────────────

    « Pareil : le sprite colle les bords de sa case » — 1er décembre.
    C'est la même mesure que pour les places d'équipe des boîtes, sur
    l'autre feuille : la place laissée au dessin doit être plus petite
    que la case.  */
{
  const vu = await p.evaluate(() =>
    [...document.querySelectorAll("[data-wm-carnet-equipe] img.wm-dash__sprite")].map((i) => ({
      vu: [i.offsetWidth, i.offsetHeight],
      vrai: [i.naturalWidth, i.naturalHeight],
      place: i.parentElement.clientWidth,
    }))
  );
  dire(
    "LES SPRITES FONT 76 px AU PLUS, jamais agrandis, jamais plus larges que leur case",
    vu.length === 3 &&
      vu.every((x) =>
        x.vrai[0] > 0 && x.vu[0] <= Math.min(76, x.vrai[0]) &&
        x.vu[1] <= Math.min(76, x.vrai[1]) &&
        x.vu[0] <= x.place
      ),
    JSON.stringify(vu),
  );
}

/*  ── LE SOUS-TITRE DE LA BARRE, ET PLUS D'EMBLÈME ──────────────────

    « Pourquoi dans la barre latérale, tu affiches encore la photo du
    groupe ? Dans le sous-titre, ajoute le groupe » — 1er décembre.

    SON NOM ET PAS SA CLÉ : la base porte « hardi », le lecteur doit
    lire « Hardi ». C'est la paire que le répertoire a failli confondre
    le 30 novembre, et le capital de la première lettre est ce qui les
    distingue.  */
{
  const vu = await p.evaluate(() => {
    const barre = document.querySelector(".wm-carnet__barre");
    return {
      etat: barre?.querySelector("[data-wm-carnet-etat]")?.textContent?.trim() ?? "",
      embleme: document.querySelectorAll("[data-wm-carnet-embleme]").length,
      imagesDeGroupe: [...(barre?.querySelectorAll("img") ?? [])]
        .filter((i) => /groupes\//.test(i.getAttribute("src") ?? "")).length,
    };
  });
  dire(
    "le sous-titre dit le groupe, le palier et les pokédollars — et l'emblème a quitté la barre",
    /^Hardi · Palier 2 · /.test(vu.etat) && /pokédollars$/.test(vu.etat) &&
      vu.embleme === 0 && vu.imagesDeGroupe === 0,
    JSON.stringify(vu),
  );
}

/*  ── LE LIEN VERS SA TRAINER CARD ──────────────────────────────────

    « Le maître du jeu » — 23 décembre : c'est lui qui poste les cartes.
    L'auteur du sujet ne dit donc plus rien, son titre si.  */
for (
  const [quoi, cartes, vers] of [
    [
      "sa carte, postée par le Maître du Jeu, se retrouve par son titre",
      [
        { compte: 3, sujet: "/t999-carte-dresseur-mo", titre: "Carte dresseur — Mo" },
        {
          compte: 3,
          sujet: "/t1021-carte-dresseur-eliott-vanner",
          titre: "Carte dresseur — Eliott Vanner",
        },
      ],
      "/t1021-carte-dresseur-eliott-vanner",
    ],
    [
      "la carte d'un autre ne devient pas la sienne",
      [{ compte: 3, sujet: "/t999-carte-dresseur-mo", titre: "Carte dresseur — Mo" }],
      "/f45-cartes-dresseur",
    ],
    ["section muette : le lien mène à la section", null, "/f45-cartes-dresseur"],
  ]
) {
  const { q } = await monter({ cartesPostees: cartes });
  await q.click('[data-wm-carnet-onglet="mon-jeu"]');
  await q.waitForTimeout(500);
  const vu = await q.evaluate(() => {
    const b = document.querySelector("[data-wm-carnet-poster-carte]");
    return {
      mot: b?.textContent?.trim() ?? "",
      vers: b?.getAttribute("href") ?? "",
    };
  });
  dire(
    quoi,
    vu.mot === "Ma Trainer Card" && vu.vers === vers,
    JSON.stringify(vu),
  );
  await q.close();
}

/*  ── LE CHAMP QUI CHANGE L'IMAGE (0085) ────────────────────────────

    « Dans "Mon jeu", pourquoi je peux pas modifier mon image ? » —
    1er décembre.

    QUATRE CHOSES, ET ELLES TOMBENT SÉPARÉMENT : le champ part rempli
    de ce qui est en base ; l'écriture part en `PATCH` AVEC son filtre
    de ligne ; le portrait se repeint sans relire le carnet ; et la
    phrase le dit.  */
{
  const { q, appels } = await monter();
  await q.click('[data-wm-carnet-onglet="mon-jeu"]');
  await q.waitForTimeout(200);
  const depart = await q.evaluate(() => ({
    montre: document.querySelector("[data-wm-carnet-avatar-forme]")?.hidden === false,
    valeur: document.querySelector("[data-wm-carnet-avatar-champ]")?.value ?? null,
  }));
  await q.click("[data-wm-carnet-avatar-ouvrir]");
  dire(
    "le champ attend derrière le crayon, rempli de l'adresse qui est en base",
    depart.montre === false && await q.isVisible("[data-wm-carnet-avatar-champ]") &&
      (depart.valeur ?? "").endsWith("359.png"),
    JSON.stringify(depart),
  );

  await q.fill("[data-wm-carnet-avatar-champ]", "https://exemple.test/neuve.png");
  await q.click("[data-wm-carnet-avatar-garder]");
  await q.waitForTimeout(400);
  const apres = await q.evaluate(() => ({
    dit: document.querySelector("[data-wm-carnet-avatar-dit]")?.textContent?.trim() ?? "",
    portraits: [...document.querySelectorAll("[data-wm-carnet-portrait] img")]
      .map((i) => i.getAttribute("src")),
  }));
  const ecrits = appels.filter((a) => a.ou === "garder-avatar");
  dire(
    "garder écrit la colonne en PATCH, avec le filtre de ligne",
    ecrits.length === 1 && ecrits[0].methode === "PATCH" && ecrits[0].filtre === true &&
      ecrits[0].corps.avatar === "https://exemple.test/neuve.png",
    JSON.stringify(ecrits),
  );
  dire(
    "et les deux portraits suivent, sans relire le carnet",
    apres.portraits.length === 2 &&
      apres.portraits.every((s) => s === "https://exemple.test/neuve.png") &&
      /gardé/.test(apres.dit),
    JSON.stringify(apres),
  );
  await q.close();
}

{
  //  VIDER LE CHAMP RETIRE L'IMAGE, et la colonne reçoit `null` — pas
  //  une chaîne vide. Deux façons d'écrire « rien » dans la même
  //  colonne finissent par se traiter différemment quelque part.
  const { q, appels } = await monter();
  await q.click('[data-wm-carnet-onglet="mon-jeu"]');
  await q.waitForTimeout(200);
  await q.click("[data-wm-carnet-avatar-ouvrir]");
  await q.fill("[data-wm-carnet-avatar-champ]", "");
  await q.click("[data-wm-carnet-avatar-garder]");
  await q.waitForTimeout(400);
  const vu = await q.evaluate(() => ({
    cadresMontres: [...document.querySelectorAll("[data-wm-carnet-portrait]")]
      .filter((e) => e.hidden === false).length,
    dit: document.querySelector("[data-wm-carnet-avatar-dit]")?.textContent?.trim() ?? "",
  }));
  const ecrits = appels.filter((a) => a.ou === "garder-avatar");
  dire(
    "vider le champ écrit `null` et retire les deux cadres",
    ecrits.length === 1 && ecrits[0].corps.avatar === null &&
      vu.cadresMontres === 0 && /retiré/.test(vu.dit),
    JSON.stringify({ ecrits, vu }),
  );
  await q.close();
}

{
  //  UN REFUS DE LA BASE SE DIT. Sans ça, le champ laisse croire que
  //  c'est gardé et l'image revient à l'ancienne au rechargement —
  //  exactement la panne de `rp_modele`, en silencieux.
  const { q } = await monter({ avatarRefuse: true });
  await q.click('[data-wm-carnet-onglet="mon-jeu"]');
  await q.waitForTimeout(200);
  await q.click("[data-wm-carnet-avatar-ouvrir]");
  await q.fill("[data-wm-carnet-avatar-champ]", "https://exemple.test/refusee.png");
  await q.click("[data-wm-carnet-avatar-garder]");
  await q.waitForTimeout(400);
  const vu = await q.evaluate(() => ({
    dit: document.querySelector("[data-wm-carnet-avatar-dit]")?.textContent?.trim() ?? "",
    rendu: document.querySelector("[data-wm-carnet-avatar-garder]")?.disabled === false,
    portrait: document.querySelector("[data-wm-carnet-portrait] img")?.getAttribute("src") ??
      "",
  }));
  dire(
    "un refus de la base se dit, le bouton revient, et l'ancienne image reste",
    /n'a pas pu être gardée/.test(vu.dit) && vu.rendu && vu.portrait.endsWith("359.png"),
    JSON.stringify(vu),
  );
  await q.close();
}

/*  ── LA BARRE MONTRE LE MÊME AVATAR ────────────────────────────────

    « Dans la barre latérale : l'image doit correspondre à celle de
    l'avatar qu'on met dans Mon Jeu. » — 1er décembre. Donc on compare
    les DEUX adresses entre elles, et pas chacune à une constante du
    harnais : c'est exactement l'erreur que le contrôle des sprites
    avait faite — comparer ce que le module écrit à ce que le module
    écrit.  */
{
  const vu = await p.evaluate(() => {
    const barre = document.querySelector(".wm-carnet__barre [data-wm-carnet-portrait] img");
    const jeu = document.querySelector(
      "[data-wm-carnet-page='mon-jeu'] [data-wm-carnet-portrait] img",
    );
    return {
      barre: barre?.getAttribute("src") ?? "",
      jeu: jeu?.getAttribute("src") ?? "",
      visible: barre === null
        ? false
        : barre.closest("[data-wm-carnet-portrait]").hidden === false,
    };
  });
  dire(
    "la barre latérale porte le même avatar que « Mon jeu »",
    vu.barre !== "" && vu.barre === vu.jeu && vu.visible,
    JSON.stringify(vu),
  );
}

/*  ── SANS AVATAR, AUCUN CADRE ──────────────────────────────────────

    La colonne est nulle pour tout personnage validé avant la 0079, et
    la clé est carrément ABSENTE de la réponse tant que la 0084 n'est
    pas posée. Les deux doivent se taire pareil : un anneau beige vide
    serait pire que rien.  */
{
  const sansRien = { ...CARNET, dresseur: { ...CARNET.dresseur } };
  delete sansRien.dresseur.avatar;
  const { q } = await monter({ reponse: sansRien });
  await q.click('[data-wm-carnet-onglet="mon-jeu"]');
  await q.waitForTimeout(200);
  const vu = await q.evaluate(() => ({
    cadres: document.querySelectorAll("[data-wm-carnet-portrait]").length,
    montres: [...document.querySelectorAll("[data-wm-carnet-portrait]")]
      .filter((e) => e.hidden === false).length,
    images: document.querySelectorAll("[data-wm-carnet-portrait] img").length,
    //  ET LE RESTE DE LA PAGE TIENT : un `undefined` lu sans garde
    //  aurait pu casser la peinture enti\u00e8re, et le nom serait rest\u00e9 \u00e0
    //  son tiret.
    nom: document.querySelector("[data-wm-carnet-jeu-nom]")?.textContent?.trim() ?? "",
  }));
  dire(
    "sans avatar, pas d'anneau vide \u2014 et le reste de \u00ab Mon jeu \u00bb se peint quand m\u00eame",
    vu.cadres === 2 && vu.montres === 0 && vu.images === 0 && vu.nom === "Eliott Vanner",
    JSON.stringify(vu),
  );
  await q.close();
}

{
  /*  ── LE SAC EST UNE GRILLE DE JEU (piste F, 23 décembre) ─────────

      « J'aimerai améliorer l'affichage du sac », avec quatre captures
      d'inventaires de jeux, et la piste F choisie sur le canvas : les
      poches en onglets, l'argent, des cases toutes pareilles qui portent
      leur nom, les cases vides jusqu'au bout de la ligne, la légende,
      et une fiche qui garde sa place.  */
  await p.click("[data-wm-carnet-onglet='mon-sac']");
  await p.waitForTimeout(150);
  const vu = await p.evaluate(() => {
    const cases = [...document.querySelectorAll("[data-wm-carnet-sac] .wm-carnet__case-objet")];
    const vides = [...document.querySelectorAll("[data-wm-carnet-sac] .wm-carnet__case-vide")];
    const tailles = [...cases, ...vides].map((e) => {
      const r = e.getBoundingClientRect();
      return `${Math.round(r.width)}x${Math.round(r.height)}`;
    });
    const grille = document.querySelector("[data-wm-carnet-sac] .wm-carnet__cases");
    const colonnes = getComputedStyle(grille).gridTemplateColumns.split(" ").length;
    const f = document.querySelector("[data-wm-carnet-sac-fiche]");
    return {
      onglets: [...document.querySelectorAll(".wm-carnet__sac-onglet")].map((b) =>
        `${b.firstChild.textContent}:${b.querySelector("small")?.textContent}${
          b.disabled ? "-" : ""
        }${b.getAttribute("aria-selected") === "true" ? "*" : ""}`
      ),
      solde: document.querySelector(".wm-carnet__sac-solde")?.textContent ?? "",
      objets: cases.map((e) => e.getAttribute("aria-label") ?? ""),
      noms: cases.map((e) => e.querySelector(".wm-carnet__case-nom")?.textContent ?? ""),
      quantites: cases.map((e) =>
        e.querySelector(".wm-carnet__case-combien")?.textContent ?? ""
      ),
      marques: cases.map((e) =>
        e.querySelector(".wm-carnet__case-marque")?.className.split("--")[1] ?? ""
      ),
      vides: vides.length,
      colonnes,
      tailles: [...new Set(tailles)],
      choisi: cases.findIndex((e) => e.getAttribute("aria-pressed") === "true"),
      ficheOuverte: f?.hidden === false,
      legende: [...document.querySelectorAll(".wm-carnet__sac-legende li")].map((l) =>
        l.textContent.trim()
      ),
      consigne: document.querySelector(".wm-carnet__sac-consigne")?.textContent ?? "",
      barreAvant: document.querySelector(".wm-carnet__sac")?.previousElementSibling
        ?.classList.contains("wm-carnet__sac-barre") ?? false,
      piedApres: document.querySelector(".wm-carnet__sac")?.nextElementSibling
        ?.classList.contains("wm-carnet__sac-pied") ?? false,
    };
  });
  dire(
    "les poches sont des onglets, « Tout » ouvert, une poche vide grisée",
    vu.onglets[0] === "Tout:4*" && vu.onglets.includes("Attraper:2") &&
      vu.onglets.includes("Soigner:1") && vu.onglets.includes("CT:1") &&
      vu.onglets.includes("Fossiles:0-") && vu.barreAvant &&
      /^\d[\d\u202f]* ₽ · 4 objets$/.test(vu.solde),
    JSON.stringify({ onglets: vu.onglets, solde: vu.solde }),
  );
  dire(
    "chaque case porte son nom, sa quantité et la marque de sa poche",
    vu.objets.length === 4 &&
      vu.objets.some((l) => l.startsWith("Poké Ball, 4 en stock")) &&
      vu.noms.includes("Poké Ball") && vu.quantites.includes("4") &&
      vu.marques.includes("rond") && vu.marques.includes("carre") &&
      vu.marques.includes("barre"),
    JSON.stringify({ noms: vu.noms, quantites: vu.quantites, marques: vu.marques }),
  );
  dire(
    "LES CASES VIDES VONT AU BOUT DE LA LIGNE, au moins quatre lignes, toutes de la même taille",
    vu.vides > 0 && (vu.objets.length + vu.vides) % vu.colonnes === 0 &&
      (vu.objets.length + vu.vides) / vu.colonnes >= 4 &&
      vu.tailles.length === 1 && vu.tailles[0] === "104x104",
    JSON.stringify({ vides: vu.vides, colonnes: vu.colonnes, tailles: vu.tailles }),
  );
  dire(
    "LA FICHE EST OUVERTE SUR LE PREMIER OBJET : elle a sa place, elle n'est jamais vide",
    vu.choisi === 0 && vu.ficheOuverte,
    JSON.stringify({ choisi: vu.choisi, ficheOuverte: vu.ficheOuverte }),
  );
  dire(
    "le pied dit quoi faire à la souris, et la légende ne nomme que les marques montrées",
    vu.piedApres && vu.consigne === "Clique une case pour voir sa fiche." &&
      vu.legende.join(" | ") === "attraper | soigner | CT | engagé",
    JSON.stringify({ consigne: vu.consigne, legende: vu.legende }),
  );

  //  ── LA CT A UN NOM, ET ELLE N'EST PAS DANS `objets.json` ────────
  //
  //  Les cent CT vivent dans `ct.json`, avec leur capacité et leur
  //  type, parce que la boutique spéciale en a besoin. Le sac ne
  //  savait pas les nommer : une CT achetée tombait dans « Pas encore
  //  au catalogue », avec son numéro d'objet pour tout nom.
  dire(
    "une CT du sac porte son nom, pas son numéro d'objet",
    vu.objets.some((l) => l.startsWith("CT02 — Jackpot, 1 en stock")) &&
      !vu.onglets.some((o) => o.startsWith("Hors catalogue")),
    JSON.stringify(vu.objets),
  );

  //  ── UN ONGLET NE MONTRE QUE SA POCHE ; LES FLÈCHES SAUTENT LES VIDES
  await p.click(".wm-carnet__sac-onglet[data-wm-poche='soin']");
  await p.waitForTimeout(80);
  const soin = await p.evaluate(() => ({
    noms: [...document.querySelectorAll("[data-wm-carnet-sac] .wm-carnet__case-nom")].map((e) =>
      e.textContent
    ),
    fiche: document.querySelector("[data-wm-carnet-sac-fiche] .wm-carnet__sac-nom")
      ?.textContent ?? "",
  }));
  await p.click(".wm-carnet__sac-fleche[aria-label='Poche suivante']");
  await p.waitForTimeout(80);
  const suivante = await p.evaluate(() =>
    document.querySelector(".wm-carnet__sac-onglet[aria-selected='true']")?.dataset.wmPoche
  );
  await p.click(".wm-carnet__sac-onglet[data-wm-poche='tout']");
  await p.waitForTimeout(80);
  dire(
    "un onglet ne montre que sa poche, la fiche suit, et « › » saute les poches vides",
    soin.noms.join(",") === "Potion" && soin.fiche === "Potion" && suivante === "ct",
    JSON.stringify({ soin, suivante }),
  );

  //  ── CLIQUER UNE CASE OUVRE SA FICHE ─────────────────────────────
  //
  //  « A droite, les infos de l'objet, une petite description, son
  //  image en plus grand. » — 3 décembre.
  await p.click("[data-wm-carnet-sac] .wm-carnet__case-objet");
  await p.waitForTimeout(80);
  const ouverte = await p.evaluate(() => {
    const f = document.querySelector("[data-wm-carnet-sac-fiche]");
    return {
      visible: f?.hidden === false,
      poche: f?.querySelector(".wm-carnet__sac-poche")?.textContent?.trim() ?? "",
      nom: f?.querySelector(".wm-carnet__sac-nom")?.textContent?.trim() ?? "",
      combien: f?.querySelector(".wm-carnet__sac-combien")?.textContent?.trim() ?? "",
      grande: f?.querySelector(".wm-carnet__sac-grande") !== null,
      jauge: f?.querySelector(".wm-carnet__sac-jauge") !== null,
      choisi: document.querySelectorAll(
        "[data-wm-carnet-sac] .wm-carnet__case-objet[aria-pressed='true']",
      ).length,
    };
  });
  dire(
    "cliquer une case ouvre la fiche de l'objet, avec son image et sa jauge",
    ouverte.visible && ouverte.poche === "Pour attraper" && ouverte.nom !== "" &&
      /^Tu en as \d+\.$/.test(ouverte.combien) && ouverte.grande && ouverte.jauge &&
      ouverte.choisi === 1,
    JSON.stringify(ouverte),
  );

  //  ── CE QUE LES SUJETS OUVERTS ENGAGENT (23 décembre) ────────────
  //
  //  « comment va-t-on gérer la gestion du sac à travers les divers
  //  sujets ouverts par le joueur ? » Rien n'est réservé ; la case
  //  engagée porte un point, celle qui manquera un point sombre et un
  //  cadre, et la fiche dit où l'objet est engagé.
  const engage = await p.evaluate(() => {
    const cases = [...document.querySelectorAll("[data-wm-carnet-sac] .wm-carnet__case-objet")];
    const trouve = (nom) =>
      cases.find((c) => (c.getAttribute("aria-label") ?? "").startsWith(nom));
    const ball = trouve("Poké Ball");
    const sup = trouve("Super Ball");
    const potion = trouve("Potion");
    ball?.click();
    const f = document.querySelector("[data-wm-carnet-sac-fiche]");
    return {
      ballMarquee: ball?.classList.contains("wm-carnet__case-objet--manque") ?? false,
      ballPoint: ball?.querySelector(".wm-carnet__case-engage--manque") !== null,
      ballEtiquette: ball?.getAttribute("aria-label") ?? "",
      superPoint:
        sup?.querySelector(".wm-carnet__case-engage:not(.wm-carnet__case-engage--manque)") !==
          null,
      superEtiquette: sup?.getAttribute("aria-label") ?? "",
      potionMarquee: potion?.classList.contains("wm-carnet__case-objet--manque") ?? true,
      potionPoint: potion?.querySelector(".wm-carnet__case-engage") !== null,
      jauge: f?.querySelector(".wm-carnet__sac-jauge-engage")?.style.width ?? "",
      manque: f?.querySelector(".wm-carnet__sac-dit--manque")?.textContent.trim() ?? "",
      liens: [...(f?.querySelectorAll(".wm-carnet__sac-engage a") ?? [])].map((a) =>
        `${a.textContent.trim()}→${a.getAttribute("href")}`
      ),
      lignes: [...(f?.querySelectorAll(".wm-carnet__sac-engage li") ?? [])].map((l) =>
        l.textContent.trim()
      ),
    };
  });
  dire(
    "LA CASE QUI MANQUERA SE MARQUE, celle qui est engagée a son point, et les étiquettes le disent",
    engage.ballMarquee && engage.ballPoint && !engage.potionMarquee && !engage.potionPoint &&
      engage.superPoint &&
      engage.ballEtiquette ===
        "Poké Ball, 4 en stock, il en manquera 2 pour tes sujets ouverts" &&
      engage.superEtiquette === "Super Ball, 5 en stock, dont 1 engagé dans tes sujets ouverts",
    JSON.stringify(engage),
  );
  dire(
    "LA FICHE DIT OÙ L'OBJET EST ENGAGÉ, et combien il en manquera",
    engage.jauge === "100%" && engage.manque === "4 engagés · il en manquera 2." &&
      engage.liens.join(" ") === "Au sommet du Mont→/t1040- Forêt d'Émeraude→/t1052-" &&
      engage.lignes.join(" | ") === "Au sommet du Mont ×4 | Forêt d'Émeraude ×2",
    JSON.stringify(engage),
  );
}

{
  /*  ── LA CT S'APPREND DEPUIS LE SAC ───────────────────────────────

      « Si c'est une CT, permettre de l'apprendre à l'un de nos
      pokémons : lequel, pour remplacer quelle attaque ? » — 3 décembre.

      LE GESTE EXISTAIT CÔTÉ POKÉMON depuis la 0090, dans « Mes
      boîtes ». Ici il part de l'objet, ce qui est l'autre moitié de la
      même question — et il passe par les mêmes deux fonctions, jamais
      par une écriture sur `pokemon_capacite`.  */
  const { q, appels } = await monter();
  await q.click('[data-wm-carnet-onglet="mon-sac"]');
  await q.waitForTimeout(250);
  const trouvee = await q.evaluate(() => {
    const b = [...document.querySelectorAll("[data-wm-carnet-sac] .wm-carnet__case-objet")]
      .find((x) => (x.getAttribute("aria-label") ?? "").startsWith("CT02"));
    if (b === undefined) return false;
    b.click();
    return true;
  });
  await q.waitForTimeout(100);
  const fiche = await q.evaluate(() => {
    const f = document.querySelector("[data-wm-carnet-sac-fiche]");
    return {
      titres: [...(f?.querySelectorAll(".wm-carnet__sac-titre") ?? [])].map((e) =>
        e.textContent.trim()
      ),
      qui: [...(f?.querySelectorAll(".wm-carnet__sac-choix button") ?? [])].map((e) =>
        e.textContent.trim()
      ),
      dit: [...(f?.querySelectorAll(".wm-carnet__sac-dit") ?? [])].map((e) =>
        e.textContent.trim()
      ),
    };
  });
  dire(
    "la fiche d'une CT dit qui peut l'apprendre, et qu'elle se consomme",
    trouvee && fiche.titres.includes("Qui peut l'apprendre") &&
      fiche.qui.includes("Onix") &&
      fiche.dit.includes("Une CT se consomme en l'utilisant."),
    JSON.stringify(fiche),
  );

  //  LE CLIC PASSE PAR `utiliser_une_ct`, AVEC LE NUMÉRO DE LA CT et
  //  l'identifiant du Pokémon choisi. Le décor répond `A_CHOISIR` :
  //  les quatre cases sont prises, et c'est au joueur de dire laquelle
  //  il oublie — la 0087 refuse de le faire à sa place.
  await q.click(".wm-carnet__sac-choix button");
  await q.waitForTimeout(400);
  const appel = appels.find((a) => a.ou === "utiliser_une_ct");
  dire(
    "cliquer un Pokémon appelle la fonction avec le numéro de la CT",
    appel?.corps?.p?.numero === 2 && appel?.corps?.p?.pokemonId === "p1",
    JSON.stringify(appel?.corps?.p ?? null),
  );
  await q.close();
}

{
  await p.click("[data-wm-carnet-onglet='mon-pokedex']");
  await p.waitForTimeout(250);
  //  ── PISTE D (23 décembre) : la grille de A, les zones de B ──────
  //
  //  ON NE POSE QUE LA PAGE : quarante cases, plus neuf cent
  //  cinquante-cinq. Les trois espèces vues du décor (Tutafeh, Onix,
  //  Crabicoque) vivent toutes aux Steppes Arides : on y va pour
  //  mesurer les totaux et les trois dessins.
  await p.click("[data-wm-dex-zone]");
  await p.click("[data-wm-dex-tuile='zone-36']");
  await p.waitForTimeout(150);
  //  SOIXANTE-SIX ESPÈCES AUX STEPPES, DONC DEUX PAGES : Onix est sur
  //  la première, Tutafeh et Crabicoque sur la seconde.
  const page1 = await p.evaluate(() =>
    document.querySelectorAll(".wm-carnet__case--attrape").length
  );
  await p.click("[data-wm-dex-page='2']");
  await p.waitForTimeout(120);
  const vu = await p.evaluate(() => ({
    cases: document.querySelectorAll("[data-wm-carnet-grille] .wm-carnet__case").length,
    attrapees: document.querySelectorAll(".wm-carnet__case--attrape").length,
    croisees: document.querySelectorAll(".wm-carnet__case--croise").length,
    balles: document.querySelectorAll(".wm-carnet__case--attrape .wm-carnet__case-ball").length,
    ballesAilleurs: document.querySelectorAll(
      ".wm-carnet__case:not(.wm-carnet__case--attrape) .wm-carnet__case-ball",
    ).length,
    compte: document.querySelector("[data-wm-carnet-dex-compte]")?.textContent?.trim() ?? "",
    total: document.querySelector("[data-wm-carnet-dex-total]")?.textContent?.trim() ?? "",
    nomsCaches: [...document.querySelectorAll(".wm-carnet__case--inconnu .wm-carnet__case-nom")]
      .every((n) => n.textContent === ""),
    numeros: [...document.querySelectorAll(".wm-carnet__case-no")].every((n) =>
      /^N° \d+$/.test(n.textContent ?? "")
    ),
    peint: (() => {
      const lire = (classe) => {
        const c = document.querySelector(`.wm-carnet__case--${classe} img`);
        if (c === null) return null;
        const st = getComputedStyle(c);
        return { filtre: st.filter, opacite: st.opacity, fit: st.objectFit };
      };
      return { inconnu: lire("inconnu"), croise: lire("croise"), attrape: lire("attrape") };
    })(),
    filtres: document.querySelectorAll("[data-wm-carnet-filtres] button").length,
  }));
  dire(
    //  LE COMPTE SE LIT DANS LE FICHIER, il ne s'écrit pas ici (955
    //  depuis le 6 novembre).
    "le Pokédex dit ses totaux, et ses trois états se distinguent : ombre, noir et blanc, couleur avec Poké Ball",
    vu.compte === "2" && vu.total === String(AU_DEX).replace(/\B(?=(\d{3})+$)/g, "\u202f") &&
      page1 === 1 && vu.attrapees === 1 && vu.croisees === 1 && vu.balles === 1 &&
      vu.ballesAilleurs === 0 &&
      vu.nomsCaches && vu.numeros &&
      /brightness\(0\)/.test(vu.peint?.inconnu?.filtre ?? "") &&
      /grayscale\(1\)/.test(vu.peint?.croise?.filtre ?? "") &&
      Number(vu.peint?.croise?.opacite) < 1 &&
      vu.peint?.attrape?.filtre === "none" &&
      Number(vu.peint?.attrape?.opacite) === 1 &&
      vu.peint?.attrape?.fit === "scale-down" &&
      vu.filtres === 3,
    JSON.stringify({ page1, ...vu }),
  );
  //  ET ON REVIENT À TOUT, pour les contrôles suivants.
  await p.click("[data-wm-dex-retour]");
  await p.waitForTimeout(120);
}

{
  //  ── OÙ POINTENT LES IMAGES ──────────────────────────────────────
  //
  //  TROUVÉ LE 4 NOVEMBRE, APRÈS L'ANNEXE DE LA CARTE. Le carnet
  //  écrivait `assets/pokemon/<id>.png`, `assets/badges/<slug>.png` et
  //  `assets/items/<slug>.png` à la main. AUCUN de ces trois dossiers
  //  n'existe dans le dépôt : neuf cent trente-trois sprites, onze
  //  badges et toutes les vignettes d'objet étaient en 404, sans que
  //  rien ne le dise — la page restait debout, avec des trous.
  //
  //  CE HARNAIS NE L'AVAIT PAS VU PARCE QU'IL SERVAIT UN CARRÉ VIDE à
  //  la place de tout fichier manquant. On ne peut pas vérifier que
  //  les fichiers existent — les 1 838 sprites vivent sur le Mac, pas
  //  dans ce bac à sable — mais on peut vérifier OÙ ON LES DEMANDE, et
  //  c'est ce qui aurait suffi.
  const vu = await p.evaluate(() => {
    const src = (s) =>
      [...document.querySelectorAll(s)].map((i) => i.getAttribute("src") ?? "");
    return {
      dex: src("[data-wm-carnet-grille] img").slice(0, 40),
      combien: document.querySelectorAll("[data-wm-carnet-grille] img").length,
    };
  });
  dire(
    "les sprites du Pokédex vont chercher `assets/sprites-figes/`, pas un dossier vide",
    vu.combien > 0 &&
      vu.dex.every((u) => /\/assets\/sprites-figes\/[^/]+\/\d+\.(png|gif)$/.test(u)),
    JSON.stringify({
      combien: vu.combien,
      premier: vu.dex[0],
      mauvais: vu.dex.filter((u) => !/sprites-figes/.test(u)).slice(0, 3),
    }),
  );
}

{
  await p.click("[data-wm-carnet-onglet='mon-jeu']");
  await p.waitForTimeout(200);
  const vu = await p.evaluate(() => ({
    badges: [...document.querySelectorAll("[data-wm-dash-badge] img")]
      .map((i) => i.getAttribute("src") ?? ""),
    equipe: [...document.querySelectorAll("[data-wm-carnet-equipe] img")]
      .map((i) => i.getAttribute("src") ?? ""),
  }));
  dire(
    "les badges vont chercher `img/badges/`, pas `assets/badges/` qui n'existe pas",
    vu.badges.length > 0 && vu.badges.every((u) => /\/img\/badges\/[a-z]+\.png$/.test(u)),
    JSON.stringify(vu.badges.slice(0, 3)),
  );
  dire(
    "et les sprites de l'équipe aussi viennent de `assets/sprites-figes/`",
    vu.equipe.length > 0 && vu.equipe.every((u) => /sprites-figes/.test(u)),
    JSON.stringify(vu.equipe.slice(0, 3)),
  );
}

{
  await p.click("[data-wm-carnet-onglet='mon-sac']");
  await p.waitForTimeout(200);
  const vu = await p.evaluate(() => ({
    objets: [...document.querySelectorAll("[data-wm-carnet-sac] img, .wm-carnet__objet img")]
      .map((i) => i.getAttribute("src") ?? ""),
  }));
  //  LES VIGNETTES D'OBJET SONT CHEZ POKEAPI, à un commit épinglé :
  //  on ne les recopie pas dans le dépôt, la couverture dit lesquelles
  //  existent. Un objet sans vignette ne doit PAS poser d'image.
  dire(
    "les vignettes d'objet viennent de la couverture, jamais d'un `assets/items/` inexistant",
    vu.objets.every((u) => u !== "" && !/\/assets\/items\//.test(u)),
    JSON.stringify(vu.objets.slice(0, 3)),
  );
  await p.click("[data-wm-carnet-onglet='mon-pokedex']");
  await p.waitForTimeout(200);
}

{
  //  ── LES ZONES SONT REPLIÉES, ET S'OUVRENT AU CLIC ──────────────
  //
  //  « replis les zones par contre, ça s'ouvre que si on clique » —
  //  23 décembre. Et les paliers se cochent à plusieurs.
  const avant = appels.length;
  const ferme = await p.evaluate(() => ({
    cache: document.querySelector("[data-wm-dex-choix]")?.hidden === true,
    dit: document.querySelector("[data-wm-dex-zone]")?.getAttribute("aria-expanded"),
    cases: document.querySelectorAll("[data-wm-carnet-grille] li").length,
    pages: document.querySelectorAll("[data-wm-dex-page]").length,
  }));
  await p.click("[data-wm-dex-zone]");
  const tuiles = () =>
    p.evaluate(() =>
      [...document.querySelectorAll("[data-wm-dex-tuile]")].map((b) =>
        b.getAttribute("data-wm-dex-tuile")
      )
    );
  const toutes = await tuiles();
  await p.click("[data-wm-dex-paliers] button:has-text('Palier 1')");
  const palier1 = await tuiles();
  await p.click("[data-wm-dex-paliers] button:has-text('Ailleurs')");
  const palier1EtAilleurs = await tuiles();
  dire(
    "les zones sont repliées, s'ouvrent au clic, et les paliers cochés les trient",
    ferme.cache && ferme.dit === "false" && ferme.cases === 40 && ferme.pages >= 3 &&
      toutes.length === 19 && toutes[0] === "toutes" && toutes.at(-1) === "ailleurs" &&
      palier1.length === 7 && palier1.includes("zone-36") && !palier1.includes("zone-37") &&
      palier1EtAilleurs.length === 8 && palier1EtAilleurs.includes("ailleurs"),
    JSON.stringify({
      ferme,
      toutes: toutes.length,
      palier1,
      palier1EtAilleurs: palier1EtAilleurs.length,
    }),
  );
  await p.click("[data-wm-dex-tuile='zone-36']");
  await p.waitForTimeout(120);
  const vu = await p.evaluate(() => ({
    ferme: document.querySelector("[data-wm-dex-choix]")?.hidden === true,
    nom: document.querySelector("[data-wm-dex-zone-nom]")?.textContent?.trim() ?? "",
    resume: document.querySelector("[data-wm-dex-zone-resume]")?.textContent?.trim() ?? "",
    tete:
      document.querySelector("[data-wm-dex-tete]")?.textContent?.replace(/\s+/g, " ").trim() ??
        "",
    retour: document.querySelector("[data-wm-dex-retour]")?.hidden === false,
    zones: [...document.querySelectorAll("[data-wm-carnet-grille] .wm-carnet__case")]
      .every((c) => c.getAttribute("data-wm-zone") === "36"),
    adresse: location.hash,
    onglets: [...document.querySelectorAll("[data-wm-carnet-page]")]
      .filter((s) => !s.hidden).map((s) => s.getAttribute("data-wm-carnet-page")),
  }));
  dire(
    "choisir une zone referme le choix, filtre la grille, la décrit au-dessus et s'écrit dans l'adresse",
    vu.ferme && vu.nom === "Steppes Arides" && /^3 vus · 2 pris sur \d+$/.test(vu.resume) &&
      /Steppes Arides/.test(vu.tete) && /niveaux \d+ à \d+/.test(vu.tete) && vu.retour &&
      vu.zones && vu.adresse === "#zone-36" &&
      vu.onglets.length === 1 && vu.onglets[0] === "mon-pokedex" && appels.length === avant,
    JSON.stringify({ ...vu, appelsEnPlus: appels.length - avant }),
  );
}

{
  //  LES ÉTATS ET LA RECHERCHE. Un nom ne trouve QUE ce qu'on a vu :
  //  chercher une ombre par son nom, ce serait lire son nom.
  await p.click("[data-wm-filtre='attrape']");
  await p.waitForTimeout(100);
  const attrapees = await p.evaluate(() =>
    [...document.querySelectorAll("[data-wm-carnet-grille] .wm-carnet__case")].map((c) =>
      c.getAttribute("data-wm-etat")
    )
  );
  await p.click("[data-wm-filtre='toutes']");
  await p.click("[data-wm-dex-retour]");
  await p.fill("[data-wm-dex-cherche]", "onix");
  await p.waitForTimeout(100);
  const onix = await p.evaluate(() =>
    [...document.querySelectorAll("[data-wm-carnet-grille] .wm-carnet__case-nom")].map((n) =>
      n.textContent
    )
  );
  await p.fill("[data-wm-dex-cherche]", "pikachu");
  await p.waitForTimeout(100);
  const ombre = await p.evaluate(() => ({
    cases: document.querySelectorAll("[data-wm-carnet-grille] li").length,
    vide: document.querySelector("[data-wm-dex-vide]")?.hidden === false,
  }));
  await p.fill("[data-wm-dex-cherche]", "");
  await p.waitForTimeout(100);
  dire(
    "Attrapées ne montre que les attrapées, un nom ne trouve que ce qu'on a vu",
    attrapees.length === 2 && attrapees.every((e) => e === "attrape") &&
      onix.length === 1 && onix[0] === "Onix" && ombre.cases === 0 && ombre.vide,
    JSON.stringify({ attrapees, onix, ombre }),
  );
}

{
  //  ── LA FICHE D'UNE ESPÈCE ATTRAPÉE NE DIT PAS « JAMAIS » ─────────
  //
  //  Relevé le 23 décembre sur Absol : Poké Ball dans la grille,
  //  « Attrapés : jamais » dans la fiche.
  await p.click("[data-wm-dex-zone]");
  await p.click("[data-wm-dex-tuile='zone-36']");
  await p.click(".wm-carnet__case--attrape");
  await p.waitForTimeout(120);
  const vu = await p.evaluate(() => {
    const f = document.querySelector("[data-wm-carnet-fiche]");
    const dl = [...(f?.querySelectorAll("dt") ?? [])].map((
      e,
    ) => [e.textContent.trim(), e.nextElementSibling?.textContent?.trim()]);
    return {
      ouverte: f?.hidden === false,
      nom: f?.querySelector(".wm-carnet__fiche-nom")?.textContent?.trim() ?? "",
      etat: f?.querySelector(".wm-carnet__fiche-etat")?.textContent?.trim() ?? "",
      types: [...(f?.querySelectorAll(".wm-type") ?? [])].map((e) => e.textContent.trim()),
      lignes: dl.map((x) => x[0]),
      captures: dl.find((x) => x[0] === "Attrapés")?.[1] ?? null,
      lien: f?.querySelector("a")?.getAttribute("href") ?? null,
      collee: getComputedStyle(f).position,
    };
  });
  dire(
    "cliquer une espèce attrapée ouvre sa fiche, avec son type, son état, le lien vers sa zone",
    vu.ouverte && vu.nom !== "" && vu.types.length >= 1 && vu.types[0] !== "" &&
      vu.etat === "Attrapé" && vu.captures !== null && vu.captures !== "jamais" &&
      vu.lignes.includes("Où") && vu.lignes.includes("Niveaux") &&
      /^\/f\d+-$/.test(vu.lien ?? "") && vu.collee === "sticky",
    JSON.stringify(vu),
  );
}

{
  //  UNE ESPÈCE INCONNUE NE DIT PAS CE QU'ELLE EST, MAIS OÙ LA CHERCHER.
  //  « si on peut indiquer la zone dans laquelle le trouver, ce serait
  //  super » — 29 décembre. Les niveaux et le moment restent cachés, et
  //  son portrait reste une ombre : « ça doit pas afficher son sprite en
  //  couleur ».
  await p.click("[data-wm-carnet-grille] .wm-carnet__case--inconnu");
  await p.waitForTimeout(120);
  const vu = await p.evaluate(() => {
    const f = document.querySelector("[data-wm-carnet-fiche]");
    const img = f?.querySelector(".wm-carnet__fiche-cadre img");
    return {
      lignes: [...(f?.querySelectorAll("dt") ?? [])].map((e) => e.textContent.trim()),
      valeurs: [...(f?.querySelectorAll("dd") ?? [])].map((e) => e.textContent.trim()),
      nom: f?.querySelector(".wm-carnet__fiche-nom")?.textContent?.trim() ?? "",
      types: f?.querySelectorAll(".wm-type").length ?? 0,
      no: f?.querySelector(".wm-carnet__fiche-no")?.textContent?.trim() ?? "",
      lien: f?.querySelector("a") !== null && f?.querySelector("a") !== undefined,
      filtre: img ? getComputedStyle(img).filter : null,
      formes: f?.querySelector("[data-wm-dex-formes]") !== null,
    };
  });
  dire(
    "une espèce pas encore croisée dit sa zone, pas ses niveaux, et reste une ombre",
    vu.lignes.includes("Où") && !vu.lignes.includes("Niveaux") && vu.lien === true &&
      vu.filtre === "brightness(0) opacity(0.28)" && vu.formes === false,
    JSON.stringify(vu),
  );
  //  ── ELLE NE LIVRE PAS SON NOM NON PLUS ──────────────────────────
  //
  //  « Tant que je n'ai pas rencontré le pokémon, je n'ai que son
  //  numéro et aucune autre info, pas même son nom et son image reste
  //  en silhouette. » — 3 décembre. La grille cachait le nom sous une
  //  ombre et la fiche l'écrivait en gros juste à côté : des deux
  //  écrans, c'est celui qui en dit le plus qui gagne.
  dire(
    "ni son nom, ni ses types — et elle dit « Croisée : pas encore »",
    vu.nom === "" && vu.types === 0 && vu.no !== "" &&
      vu.lignes.join("|") === "Croisée|Où" && vu.valeurs[0] === "pas encore",
    JSON.stringify(vu),
  );
}

{
  //  ── LE POKÉDEX DES FORMES (29 décembre) ─────────────────────────
  //
  //  « si on a un Caninos mâle mais pas femelle, ne pas afficher le
  //  Caninos femelle comme obtenu ». Onix : le mâle est eu, la femelle
  //  non ; la bascule compte les formes et pose « 1/2 » sur sa case.
  const { q, appels } = await monter();
  await q.click('[data-wm-carnet-onglet="mon-pokedex"]').catch(() => {});
  await q.waitForTimeout(400);
  await q.fill("[data-wm-dex-cherche]", "95");
  await q.waitForTimeout(200);
  await q.click("[data-wm-carnet-grille] [data-wm-espece='95']").catch(() => {});
  await q.waitForTimeout(200);
  const fiche = await q.evaluate(() => ({
    cases: [...document.querySelectorAll("[data-wm-carnet-fiche] [data-wm-dex-forme]")].map((
      c,
    ) => [c.getAttribute("data-wm-dex-forme"), c.className.includes("--eue")]),
    titre: document.querySelector(".wm-carnet__formes-titre")?.textContent,
    bascule: [...document.querySelectorAll("[data-wm-dex-mode]")].map((b) => b.textContent),
  }));
  dire(
    "LA FICHE MONTRE LE MÂLE EU ET LA FEMELLE À TROUVER",
    JSON.stringify(fiche.cases) === JSON.stringify([["m", true], ["f", false]]) &&
      fiche.titre === "Formes · 1 sur 2" && fiche.bascule.length === 2 &&
      appels.some((a) => a.ou === "mon_pokedex_des_formes" && a.corps?.p?.forumUserId),
    JSON.stringify(fiche),
  );
  await q.click("[data-wm-dex-mode='formes']");
  await q.waitForTimeout(200);
  const pastille = await q.evaluate(() =>
    document.querySelector(
      "[data-wm-carnet-grille] [data-wm-espece='95'] [data-wm-dex-pastille]",
    )
      ?.textContent ?? null
  );
  dire(
    "« TOUTES LES FORMES » POSE « 1/2 » SUR LA CASE D'ONIX",
    pastille === "1/2",
    JSON.stringify({ pastille }),
  );
  await q.close();
}

//  UN JOUEUR QUI N'A PAS ENCORE CHOISI SA NATURE. `groupe` est
//  nullable en base, et c'est un état normal : lié avant d'avoir
//  choisi. Sans garde, la barre posait une image `groupes/.png` —
//  cassée, et visible.
{
  const sansNature = {
    ...CARNET,
    dresseur: { ...CARNET.dresseur, groupe: null },
  };
  const { q } = await monter({ reponse: sansNature });
  const vu = await q.evaluate(() => ({
    //  PLUS D'EMBLÈME DU TOUT depuis le 1er décembre. Ce qui reste à
    //  vérifier, c'est que le SOUS-TITRE ne pose pas de séparateur
    //  orphelin : « · Palier 2 · … » se lirait comme un mot manquant.
    etat: document.querySelector("[data-wm-carnet-etat]")?.textContent?.trim() ?? "",
    images: [...document.querySelectorAll(".wm-carnet__barre img")]
      .filter((i) => /\/assets\/groupes\//.test(i.getAttribute("src") ?? "")).length,
    nom: document.querySelector("[data-wm-carnet-nom]")?.textContent?.trim() ?? "",
  }));
  dire(
    "sans nature choisie, le sous-titre tombe le groupe sans laisser de séparateur",
    //  EN EXPRESSION ET PAS EN CHAÎNE ENTIÈRE : `chiffre()` sépare les
    //  milliers par une espace fine insécable, pas par une espace. Une
    //  comparaison littérale échoue sur un caractère qu'on ne voit pas.
    vu.images === 0 && /^Palier 2 · /.test(vu.etat) && /pokédollars$/.test(vu.etat) &&
      !vu.etat.includes("Hardi") && vu.nom === "Eliott Vanner",
    JSON.stringify(vu),
  );
  await q.close();
}

// ── 4 · la mise en page ─────────────────────────────────────────────

{
  const vu = await p.evaluate(() => {
    const barre = document.querySelector(".wm-carnet__barre");
    const page = document.querySelector(".wm-carnet");
    const r = barre.getBoundingClientRect();
    const rp = page.getBoundingClientRect();
    return {
      largeur: Math.round(r.width),
      //  LA BARRE PREND TOUTE LA HAUTEUR : « la barre latérale doit
      //  prendre toute la hauteur », 2 novembre, la même remarque que
      //  pour les annexes.
      aussiHauteQueLaPage: Math.abs(r.height - rp.height) <= 1,
      colleAuBordGauche: Math.round(r.left) === 0,
      //  ET LA PAGE SORT DE LA BOÎTE DE 1200 px du forum.
      pleineLargeur: Math.round(rp.width) >= document.documentElement.clientWidth - 1,
    };
  });
  dire(
    "la barre latérale prend toute la hauteur et touche le bord gauche",
    vu.largeur === 236 && vu.aussiHauteQueLaPage && vu.colleAuBordGauche && vu.pleineLargeur,
    JSON.stringify(vu),
  );
}

{
  //  ZÉRO TABLEAU, QUE DU FLEXBOX (planche 49, et « je veux pas de
  //  tableau » du 2 octobre). Un `<table>` ne se replie pas sur
  //  téléphone, et cette page en a trois qui s'y prêteraient.
  const vu = await p.evaluate(() => ({
    tableaux: document.querySelectorAll("table").length,
    //  UN SEUL FORMULAIRE SUR LA PAGE, et c'est celui de la liaison —
    //  une fois dans la vie d'un personnage. Un second champ qui
    //  apparaîtrait ici serait le signe qu'un des chemins écartés est
    //  revenu : la clé à coller, ou le code à poster.
    //  DEUX FORMULAIRES DEPUIS LE 1er DÉCEMBRE : la liaison, et le
    //  champ qui change son image. Le second est nommé ici plutôt que
    //  toléré en bloc — c'est la clé à coller et le code à poster que
    //  ce contrôle guette, et il doit continuer à les attraper.
    formulaires: [...document.querySelectorAll("form")]
      .map((f) =>
        f.hasAttribute("data-wm-carnet-liaison")
          ? "liaison"
          : f.hasAttribute("data-wm-carnet-avatar-forme")
          ? "avatar"
          : f.hasAttribute("data-wm-chat-forme")
          ? "chat"
          : "AUTRE"
      ),
    //  ET IL EST CACHÉ quand le carnet est ouvert : la liaison ne se
    //  montre que si la page n'a pas de session.
    liaisonCachee: document.querySelector("[data-wm-carnet-lier]")?.hidden === true,
  }));
  dire(
    //  TROIS DEPUIS LE 28 DÉCEMBRE (0192) : la ligne du chat d'Écrire.
    "AUCUN TABLEAU, ET TROIS FORMULAIRES NOMMÉS : LA LIAISON (CACHÉE), L'AVATAR ET LE CHAT",
    vu.tableaux === 0 && vu.formulaires.length === 3 && vu.formulaires.includes("chat") &&
      vu.formulaires.includes("liaison") && vu.formulaires.includes("avatar") &&
      vu.liaisonCachee,
    JSON.stringify(vu),
  );
}

{
  //  LA PAGE AUTONOME : la marge de 8 px du navigateur, la police de
  //  base, la barre collante. Les trois défauts payés sur les annexes
  //  le 2 novembre, et le § 0 de `08-annexes.css` les règle pour les
  //  deux pages — encore faut-il que le carnet entre dans son `:has`.
  const vu = await p.evaluate(() => {
    const corps = getComputedStyle(document.body);
    const barre = document.querySelector(".wm-retour");
    return {
      marge: corps.margin,
      police: getComputedStyle(document.querySelector(".wm-carnet")).fontFamily,
      barreCollante: getComputedStyle(barre).position,
      hauteurBarre: Math.round(barre.getBoundingClientRect().height),
    };
  });
  dire(
    "la page autonome n'a ni marge de navigateur ni police par défaut",
    vu.marge === "0px" && /Nunito/.test(vu.police) && vu.barreCollante === "sticky" &&
      vu.hauteurBarre === 56,
    JSON.stringify(vu),
  );
}

{
  //  LE BOUTON DE THÈME EST LÀ, comme sur les annexes : la page n'a
  //  pas le coin d'outils du forum, donc sans lui il n'y a aucun moyen
  //  de passer en sombre.
  const vu = await p.evaluate(() => {
    const b = document.querySelector(".wm-retour__theme");
    if (b === null) return { bouton: false };
    const avant = document.body.classList.contains("wm-sombre");
    b.click();
    const apres = document.body.classList.contains("wm-sombre");
    b.click();
    return {
      bouton: true,
      bascule: avant !== apres,
      revient: document.body.classList.contains("wm-sombre") === avant,
    };
  });
  dire(
    "le bouton de thème est posé et la bascule revient à son point de départ",
    vu.bouton && vu.bascule && vu.revient,
    JSON.stringify(vu),
  );
}

await p.close();

// ── 6 · sous 760 px ─────────────────────────────────────────────────

{
  const { q } = await monter();
  await q.setViewportSize({ width: 390, height: 844 });
  await q.waitForTimeout(200);
  const vu = await q.evaluate(() => {
    const page = document.querySelector(".wm-carnet");
    const barre = document.querySelector(".wm-carnet__barre");
    const cachee = getComputedStyle(barre).visibility === "hidden";
    document.querySelector('[data-wm-bas="onglets"]')?.click();
    return {
      empile: getComputedStyle(page).flexDirection === "column",
      cachee,
      ouverte: getComputedStyle(barre).visibility === "visible",
      //  PAS DE DÉBORDEMENT HORIZONTAL : c'est le défaut qu'on ne voit
      //  pas sur un grand écran et qui rend la page inutilisable au
      //  doigt.
      deborde: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  });
  dire(
    "sous 760 px la barre est un tiroir que « Onglets » ouvre, et rien ne déborde",
    vu.empile && vu.cachee && vu.ouverte && vu.deborde <= 0,
    JSON.stringify(vu),
  );
  await q.close();
}

// ── L'AIDE DE CHAQUE PAGE ───────────────────────────────────────────
//
//  « Sur chaque page du carnet de bord, tu vas mettre une petite aide
//  accessible quelque part qui explique l'utilité de chaque page et
//  comment l'utiliser, avec des captures d'écran. » — 18 novembre.
{
  const { q } = await monter();
  await q.waitForTimeout(250);
  const aides = await q.evaluate(() => {
    const pages = [...document.querySelectorAll("[data-wm-carnet-page]")];
    return {
      pages: pages.length,
      //  LE BOUTON EST CELUI DU TUTO DEPUIS LE 20 NOVEMBRE : « j'ai vu
      //  qu'il y avait encore le "?" au début de la page. Du coup,
      //  celui-ci tu peux le retirer. » Les sept pages servies par
      //  `aide-carnet.json` et la page « Mes RP », qui porte le sien
      //  dans le HTML, ont maintenant la MÊME coquille.
      avecAide: pages.filter((p) => p.querySelector("[data-wm-tuto-ouvrir]") !== null).length,
      //  REPLIÉES AU DÉPART, TOUTES. Une aide dépliée d'office pousse
      //  le travail vers le bas à chaque visite.
      //
      //  ET LE PANNEAU SE CHERCHE PAR L'ID QUE SON BOUTON NOMME, pas
      //  dans la page : `brancherLeTuto` le DÉPLACE à la racine du
      //  document pour qu'il passe au-dessus de la barre de retour.
      //  Le chercher dans la section ne trouvait plus rien — et une
      //  mesure qui ne trouve rien ne mesure rien.
      ouvertes: pages.filter((p) => {
        const b = p.querySelector("[data-wm-tuto-ouvrir]");
        const id = b?.getAttribute("aria-controls") ?? "";
        const pan = id === "" ? null : document.getElementById(id);
        return pan !== null && pan.hidden === false;
      }).length,
      //  UNE SEULE PAR PAGE : le carnet redessine ses pages quand les
      //  données arrivent, et deux points d'interrogation côte à côte
      //  seraient le signe que quelque chose se repose en double. La
      //  page « Mes RP » est le cas à surveiller : elle a déjà son
      //  tuto écrit à la main, et `poserLesAides` doit la sauter.
      //  UNE PAGE EN SOUS-ONGLETS (0174) en a une PAR SOUS-PAGE : « Ma
      //  fiche de liens » a celle de « La fiche » et celle de « Gestion
      //  des liens », et chacune ne se voit qu'avec sa sous-page.
      doubles: pages.filter((p) => {
        const zones = [...p.querySelectorAll("[data-wm-aide-page]")];
        return zones.length > 0
          ? zones.some((z) => z.querySelectorAll("[data-wm-tuto-ouvrir]").length !== 1) ||
            p.querySelectorAll("[data-wm-tuto-ouvrir]").length !== zones.length
          : p.querySelectorAll("[data-wm-tuto-ouvrir]").length > 1;
      }).length,
      //  ET PLUS AUCUN « ? » DANS UN EN-TÊTE : c'est exactement ce
      //  qu'elle a vu, et ce qui ne doit pas revenir.
      dansLEntete: pages.filter((p) =>
        p.querySelector(".wm-carnet__entete [data-wm-tuto-ouvrir]") !== null
      ).length,
    };
  });
  dire(
    "CHAQUE PAGE A SON AIDE, ET AUCUNE N'EST POSÉE EN DOUBLE",
    //  SEPT DEPUIS LA FUSION DU 3 DÉCEMBRE : « Mon histoire » est
    //  entré dans « Ma fiche de liens », parce que les deux
    //  remplissaient la même fiche.
    aides.pages >= 7 && aides.avecAide === aides.pages && aides.doubles === 0,
    JSON.stringify(aides),
  );
  dire(
    "ET PLUS AUCUN « ? » AU DÉBUT D'UNE PAGE — ils sont tous en bas à droite",
    aides.dansLEntete === 0,
    JSON.stringify({ dansLEntete: aides.dansLEntete }),
  );
  dire(
    "elles sont repliées au départ",
    aides.ouvertes === 0,
    `${aides.ouvertes} ouverte(s)`,
  );

  //  ON CLIQUE POUR DE VRAI, sur la page visible. Un panneau qu'on
  //  déclare ouvert sans le regarder ne prouve rien.
  await q.click('[data-wm-carnet-onglet="mon-sac"]');
  await q.waitForTimeout(150);
  await q.click('[data-wm-carnet-page="mon-sac"] [data-wm-tuto-ouvrir]');
  await q.waitForTimeout(150);
  const ouvert = await q.evaluate(() => {
    const page = document.querySelector('[data-wm-carnet-page="mon-sac"]');
    const b = page.querySelector("[data-wm-tuto-ouvrir]");
    const pan = document.getElementById(b.getAttribute("aria-controls"));
    const r = b.getBoundingClientRect();
    return {
      visible: pan.getBoundingClientRect().height > 0,
      annonce: b.getAttribute("aria-expanded"),
      cible: Math.round(r.height),
      //  EN BAS À DROITE, mesuré : à moins de 80 px des deux bords.
      //  C'est la règle du 20 novembre, et elle vaut pour les huit
      //  pages, pas seulement pour « Mes RP ».
      duBasDroit: [
        Math.round(globalThis.innerWidth - r.right),
        Math.round(globalThis.innerHeight - r.bottom),
      ],
      //  ET LE TIROIR PASSE AU-DESSUS DE LA BARRE DE RETOUR : elle est
      //  collante en plan 70, le tiroir était en 41, donc sa croix
      //  tombait dessous et le clic allait à la barre. « J'arrive pas à
      //  le fermer et il passe en dessous de la barre de navigation. »
      auDessusDeLaBarre: (() => {
        const haut = pan.getBoundingClientRect().top + 8;
        const dessus = document.elementFromPoint(
          pan.getBoundingClientRect().right - 24,
          haut,
        );
        return dessus !== null && pan.contains(dessus);
      })(),
      gestes: pan.querySelectorAll(".wm-aide__gestes li").length,
      capture: pan.querySelector(".wm-aide__capture")?.getAttribute("src") ?? null,
      //  L'ALTERNATIVE N'EST PAS VIDE : Forumactif remplit les
      //  alternatives vides avec le titre de la page et le nom du
      //  fichier — relevé le 18 novembre sur un sprite de combat.
      alt: pan.querySelector(".wm-aide__capture")?.getAttribute("alt") ?? null,
      //  ELLE DIT CE QUE LA PAGE FAIT, pas ce qu'elle contient.
      dit: pan.textContent.slice(0, 60),
    };
  });
  dire(
    "ELLE S'OUVRE AU CLIC, ET LE BOUTON L'ANNONCE",
    ouvert.visible && ouvert.annonce === "true",
    JSON.stringify({ visible: ouvert.visible, annonce: ouvert.annonce }),
  );
  dire(
    "la cible fait 44 px, elle est en bas à droite, et l'aide donne des gestes",
    ouvert.cible >= 44 && ouvert.gestes >= 3 &&
      ouvert.duBasDroit.every((d) => d >= 0 && d < 80),
    `${ouvert.cible} px · ${ouvert.gestes} geste(s) · ${JSON.stringify(ouvert.duBasDroit)}`,
  );
  dire(
    "ET LE HAUT DU TIROIR EST CLIQUABLE : il passe AU-DESSUS de la barre de retour",
    ouvert.auDessusDeLaBarre === true,
    JSON.stringify({ auDessusDeLaBarre: ouvert.auDessusDeLaBarre }),
  );

  //  ── ET ON LE REFERME POUR DE VRAI ─────────────────────────────────
  //
  //  « Quand j'ouvre le "?" en bas à droite, j'arrive pas à le
  //  fermer. » La croix était là, mais sous la barre : le clic ne
  //  l'atteignait pas. On clique donc la croix, pas une fonction.
  const quelleAide = await q.evaluate(() =>
    document.querySelector('[data-wm-carnet-page="mon-sac"] [data-wm-tuto-ouvrir]')
      ?.getAttribute("aria-controls") ?? ""
  );
  await q.click(`#${quelleAide} [data-wm-tuto-fermer]`);
  await q.waitForTimeout(200);
  const referme = await q.evaluate((id) => {
    const page = document.querySelector('[data-wm-carnet-page="mon-sac"]');
    return {
      cache: document.getElementById(id)?.hidden === true,
      annonce: page.querySelector("[data-wm-tuto-ouvrir]")?.getAttribute("aria-expanded"),
    };
  }, quelleAide);
  dire(
    "LA CROIX LE REFERME, ET LE BOUTON LE DIT",
    referme.cache === true && referme.annonce === "false",
    JSON.stringify(referme),
  );

  //  ── ET IL N'A PAS ÉTÉ BRANCHÉ DEUX FOIS ───────────────────────────
  //
  //  Les aides arrivent après le premier passage de `brancherLeTuto`,
  //  donc on la rappelle. Sans marque, le bouton de « Mes RP » aurait
  //  reçu un second écouteur : les deux basculeraient au même clic, et
  //  le panneau s'ouvrirait puis se refermerait aussitôt. Un bouton
  //  mort, pour une raison invisible.
  await q.click('[data-wm-carnet-onglet="mes-rp"]');
  await q.waitForTimeout(200);
  await q.click('[data-wm-carnet-page="mes-rp"] [data-wm-tuto-ouvrir]');
  await q.waitForTimeout(200);
  const uneSeuleFois = await q.evaluate(() => {
    const b = document.querySelector('[data-wm-carnet-page="mes-rp"] [data-wm-tuto-ouvrir]');
    const id = b?.getAttribute("aria-controls") ?? "";
    return id !== "" && document.getElementById(id)?.hidden === false;
  });
  dire(
    "LE TUTO DE « MES RP » N'A PAS ÉTÉ BRANCHÉ DEUX FOIS — il s'ouvre et il reste ouvert",
    uneSeuleFois === true,
    JSON.stringify({ uneSeuleFois }),
  );
  dire(
    "et elle porte sa capture, avec une alternative qui dit quoi",
    //  DEPUIS LE 26 DÉCEMBRE, la capture est celle de la première étape
    //  du pas à pas, et son alternative dit ce qu'elle montre.
    ouvert.capture !== null && /img\/aide\/sac-ecran\.png$/.test(ouvert.capture) &&
      /capture/.test(ouvert.alt ?? ""),
    JSON.stringify({ capture: ouvert.capture, alt: ouvert.alt }),
  );

  //  ── LE MODULE D'ACCESSIBILITÉ, ICI AUSSI ──────────────────────────
  //
  //  « Tu rajouteras aussi le module d'accessibilité ici aussi. » Il
  //  n'y était pas : le carnet est une page autonome, sans coin
  //  d'outils, et le module cherchait un coin. Il sait s'accrocher à
  //  la barre de retour depuis le 8 novembre ; c'est l'appel qui
  //  manquait.
  const confort = await q.evaluate(() => {
    const b = document.querySelector(".wm-confort__bouton");
    if (b === null) return null;
    return {
      dansLaBarre: b.closest(".wm-retour") !== null,
      annonce: b.getAttribute("aria-expanded"),
      cible: Math.round(b.getBoundingClientRect().height),
    };
  });
  dire(
    "LE RÉGLAGE DE CONFORT EST DANS LA BARRE DU CARNET",
    confort !== null && confort.dansLaBarre && confort.annonce === "false",
    JSON.stringify(confort),
  );
  await q.close();
}

// ── LES CAPTURES DE L'AIDE ──────────────────────────────────────────
//
//  `deno task carnet --captures` refait les huit images que les
//  panneaux d'aide affichent.
//
//  ELLES SONT DÉRIVÉES, PAS DESSINÉES. Une capture prise à la main
//  vieillit sans prévenir : la page change, l'image reste, et l'aide
//  se met à montrer un écran qui n'existe plus. Ici elles sortent du
//  carnet MONTÉ AVEC SES DONNÉES D'ESSAI, par le même harnais qui le
//  mesure — donc d'un carnet dont on vient de vérifier qu'il est
//  juste.
//
//  LES DONNÉES SONT CELLES DU DÉCOR, et c'est volontaire : aucune
//  capture ne montre le carnet de quelqu'un.
if (Deno.args.includes("--captures")) {
  //  CELLES QUI N'ONT PAS LEUR PAS À PAS : les autres ont leurs propres
  //  captures d'étape, prises à part.
  //  Depuis le 29 décembre, toutes l'ont : la liste est vide, et une
  //  page neuve sans pas à pas s'y ajoute.
  const PAGES = [];
  const { q } = await monter({ brouillons: TROIS });
  //  UNE FENÊTRE LARGE : la capture sert à reconnaître la page d'un
  //  coup d'œil dans un panneau d'aide, pas à lire son texte. En
  //  colonne étroite, les huit se ressembleraient toutes.
  await q.setViewportSize({ width: 1280, height: 900 });
  //  LA BARRE COLLANTE se peindrait par-dessus le haut de la page.
  await q.addStyleTag({
    content: "#modernbb .wm-retour, #modernbb .wm-coin { visibility: hidden !important; }",
  });
  mkdirSync(R + "img/aide", { recursive: true });
  for (const nom of PAGES) {
    await q.click(`[data-wm-carnet-onglet="${nom}"]`);
    await q.waitForTimeout(250);
    const section = await q.$(`[data-wm-carnet-page="${nom}"]`);
    if (section === null) {
      soucis.push(`capture : pas de page « ${nom} »`);
      continue;
    }
    //  ── LES IMAGES ABSENTES DEVIENNENT DES CASES, PAS DES CROIX ───
    //
    //  Le harnais n'a pas de réseau : les vignettes d'objet et les
    //  sprites viennent de PokeAPI, et le navigateur peint à leur
    //  place son icône d'image cassée. Sur une capture qui part dans
    //  l'aide des joueuses, ça ferait croire que le carnet est en
    //  panne.
    //
    //  ON NE CACHE PAS CE QUI EXISTE : seules les images dont la
    //  largeur naturelle vaut zéro — donc celles qui n'ont pas chargé
    //  — passent en case sourde. Celles qui sont là restent telles
    //  quelles, et la capture montre la vraie page.
    await q.evaluate(() => {
      for (const i of document.querySelectorAll("img")) {
        if (i.naturalWidth > 0) continue;
        i.style.visibility = "hidden";
      }
    });
    //  LE PANNEAU D'AIDE NE SE PHOTOGRAPHIE PAS LUI-MÊME. Il est
    //  replié, donc invisible — mais son bouton, lui, est dans
    //  l'en-tête, et une capture qui le montre apprendrait au lecteur
    //  qu'il peut cliquer sur ce qu'il est déjà en train de lire.
    //
    //  COUPÉE À 1 400 px : les 110 médailles en font 6 000, et l'aide
    //  montre une page, elle ne la remplace pas.
    await section.evaluate((e) => {
      e.style.maxHeight = "1400px";
      e.style.overflow = "hidden";
    });
    await section.screenshot({ path: `${R}img/aide/${nom}.png` });
  }
  await q.close();
  console.log(`captures : ${PAGES.length} images dans img/aide/`);

  //  ── ET LES CAPTURES QUE PLUS PERSONNE N'AFFICHE ───────────────────
  //
  //  Un onglet renommé laisse son image derrière lui, et rien ne le
  //  dit : `img/aide/mon-histoire.png` est resté là le jour où les
  //  deux onglets ont fusionné, et seule une relecture du dossier
  //  l'aurait trouvé. Un fichier dérivé que sa source ne produit plus
  //  est un fichier qui mentira le jour où quelqu'un le rouvrira pour
  //  savoir à quoi ressemblait la page.
  //
  //  LA RÉFÉRENCE EST `data/aide-carnet.json`, pas la liste ci-dessus :
  //  c'est elle que le carnet lit pour afficher les captures, donc
  //  c'est elle qui dit ce qui sert.
  const aide = JSON.parse(readFileSync(R + "data/aide-carnet.json", "utf8"));
  const servies = new Set(
    Object.values(aide.pages ?? {})
      .flatMap((p) => [p?.capture, ...(p?.etapes ?? []).map((e) => e?.capture)])
      .map((c) => String(c ?? ""))
      .filter((c) => c !== "")
      .map((c) => c.replace(/^img\/aide\//, "")),
  );
  const orphelines = [...readdirSync(R + "img/aide")]
    .filter((f) => f.endsWith(".png") && !servies.has(f));
  if (orphelines.length > 0) {
    soucis.push(
      `captures : ${orphelines.join(", ")} — plus affichée(s) par aide-carnet.json, ` +
        "à supprimer du dépôt",
    );
  } else {
    console.log(`           et aucune orpheline (${servies.size} servies)`);
  }
}

if (soucis.length > 0) console.log("\n-- ce qui reste --\n" + soucis.join("\n"));
// ══════════════════════════════════════════════════════════════════
//  LES QUATRE ÉTATS DE L'ACCUEIL
//
//  Relevé sur la page EN LIGNE le 19 novembre, à 1440 px :
//
//      lier         hidden=true  display=grid   ← s'affichait
//      présentation hidden=true  display=none   ← obéissait
//
//  Le script cachait les deux ; `display: grid` écrit dans la feuille
//  battait le `[hidden] { display: none }` du navigateur. Une
//  visiteuse non connectée voyait donc le formulaire d'adresse — qui
//  ne pouvait pas aboutir — SANS l'explication d'à côté.
//
//  Trois endroits du carnet avaient la même fuite : ce bloc, les
//  filtres de RP, et la vue en liste. Les deux derniers ont été
//  découverts par ce harnais, qui cliquait depuis des semaines des
//  boutons qu'une joueuse ne peut pas atteindre.
// ══════════════════════════════════════════════════════════════════
{
  console.log("\n── L'ACCUEIL, QUAND ON N'EST PAS CONNECTÉE ─────────────");
  const { q } = await monter({ compte: "invite" });
  await q.waitForTimeout(300);
  const vu = await q.evaluate(() => {
    const voit = (s) => {
      const e = document.querySelector(s);
      return e !== null && getComputedStyle(e).display !== "none" && e.offsetParent !== null;
    };
    const lien = document.querySelector("[data-wm-carnet-connexion-lien]");
    const foc = [...document.querySelectorAll("a[href],button,input,textarea,select")]
      .filter((e) => e.offsetParent !== null && !e.disabled);
    //  L'UNIQUE ACTION DE LA PAGE, MESURÉE. Une ancre à qui on donne
    //  une classe de bouton reste une ancre : en ligne, soulignée,
    //  haute comme son texte. Trois mesures, pas une classe lue.
    const sl = lien === null ? null : getComputedStyle(lien);
    const action = lien === null ? null : {
      hauteur: Math.round(lien.getBoundingClientRect().height),
      fond: sl.backgroundColor,
      souligne: sl.textDecorationLine,
    };
    return {
      action,
      presentation: voit("[data-wm-carnet-presentation]"),
      formulaire: voit("[data-wm-carnet-liaison]"),
      connexion: voit("[data-wm-carnet-connexion]"),
      retour: lien?.getAttribute("href") ?? null,
      onglets: voit('nav[aria-label="Les onglets du carnet"]'),
      //  CE QUI EST MARQUÉ CACHÉ EST CACHÉ — partout, pas seulement
      //  ici. C'est la règle qui tient les trois fuites d'un coup.
      cachesQuiSAffichent: [...document.querySelectorAll(".wm-carnet [hidden]")]
        .filter((e) => getComputedStyle(e).display !== "none").length,
      focusables: foc.length,
      //  LE CANAL DES PANNES DOIT ÊTRE MUET ICI : arriver déconnectée
      //  n'est pas une panne, et la ligne en terre brûlée disait la
      //  même chose que l'encadré, en plus alarmant.
      souci: (document.querySelector(".wm-carnet__souci")?.textContent ?? "").trim(),
    };
  });
  dire(
    "LA PRÉSENTATION EST LÀ — c'est l'état où elle sert le plus",
    vu.presentation === true,
    JSON.stringify(vu),
  );
  dire(
    "ET LE FORMULAIRE D'ADRESSE N'Y EST PAS — il ne pourrait pas aboutir",
    vu.formulaire === false,
    `formulaire visible : ${vu.formulaire}`,
  );
  dire(
    "on demande la connexion, et le lien ramène ici",
    vu.connexion === true && /^\/login\?redirect=/.test(vu.retour ?? ""),
    String(vu.retour),
  );
  dire(
    "ET ELLE RESSEMBLE À UNE ACTION, PAS À UNE NOTE DE BAS DE PAGE",
    vu.action !== null &&
      vu.action.hauteur >= 36 &&
      vu.action.souligne === "none" &&
      !/rgba\(0, 0, 0, 0\)|transparent/.test(vu.action.fond),
    JSON.stringify(vu.action),
  );
  dire(
    "LES ONGLETS NE SONT PAS DANS LE PARCOURS — ils ne mènent nulle part",
    vu.onglets === false,
    `onglets visibles : ${vu.onglets} · ${vu.focusables} éléments focalisables`,
  );
  dire(
    "ET RIEN DE MARQUÉ CACHÉ NE S'AFFICHE",
    vu.cachesQuiSAffichent === 0,
    `${vu.cachesQuiSAffichent} bloc(s) caché(s) mais visible(s)`,
  );
  dire(
    "ET LE CANAL DES PANNES RESTE MUET — ce n'est pas une panne",
    vu.souci === "",
    `souci : « ${vu.souci} »`,
  );
  if (Deno.args.includes("--photo")) {
    const bloc = await q.$(".wm-carnet__dehors");
    if (bloc !== null) await bloc.screenshot({ path: "carnet-decouverte.png" });
  }
  await q.close();
}

{
  //  ── L'ÉTAT 3 : LE LIEN EST PARTI ──────────────────────────────
  //
  //  Le formulaire restait en place sous le message de succès : même
  //  champ, même bouton. Le deuxième clic ne redemande pas un lien,
  //  il répond « trop de demandes d'un coup » — ce qui se lit comme
  //  une panne alors que le premier est déjà dans la boîte.
  console.log("\n── QUAND LE LIEN EST PARTI ────────────────────────────");
  const { q } = await monter({ laissez: null });
  await q.waitForTimeout(300);
  await q.fill("#wm-courriel", "eliott@exemple.test");
  await q.click('[data-wm-carnet-liaison] button[type="submit"]');
  await q.waitForTimeout(400);
  const apres = await q.evaluate(() => {
    const voit = (s) => {
      const e = document.querySelector(s);
      return e !== null && getComputedStyle(e).display !== "none" && e.offsetParent !== null;
    };
    return {
      formulaire: voit("[data-wm-carnet-liaison]"),
      parti: voit("[data-wm-carnet-parti]"),
      adresse: document.querySelector("[data-wm-carnet-parti-adresse]")?.textContent?.trim(),
      message: document.querySelector("[data-wm-carnet-lier-dit]")?.textContent?.trim()?.slice(
        0,
        40,
      ),
    };
  });
  dire(
    "LE FORMULAIRE S'EFFACE, ET L'ADRESSE S'AFFICHE",
    apres.formulaire === false && apres.parti === true &&
      (apres.adresse ?? "").includes("eliott@exemple.test"),
    JSON.stringify(apres),
  );
  const lEtat = await q.evaluate(() => ({
    message: document.querySelector("[data-wm-carnet-lier-dit]")?.textContent ?? "",
    spams: document.querySelector(".wm-carnet__parti-spams")?.textContent ?? "",
    titre: document.querySelector(".wm-carnet__parti-titre")?.textContent ?? "",
    etape: document.querySelector("[data-wm-carnet-progres]")?.dataset.etape,
    renvoi: document.querySelector("[data-wm-carnet-renvoyer]")?.disabled,
    attente: document.querySelector("[data-wm-carnet-renvoi-attente]")?.textContent ?? "",
    bloque: document.querySelector("[data-wm-carnet-bloque]")?.hidden === false &&
      document.querySelector("[data-wm-carnet-bloque] a")?.getAttribute("href") ===
        "/t995-demandes",
  }));
  dire(
    "« REGARDE TES E-MAILS », LES SPAMS NOMMÉS, LE QUART D'HEURE DIT",
    /Regarde tes e-mails/.test(lEtat.titre) && /spams/.test(lEtat.spams) &&
      /quart d'heure/.test(lEtat.message),
    JSON.stringify(lEtat),
  );
  dire(
    "LA BARRE PASSE À L'ÉTAPE 3, ET LE RENVOI ATTEND 45 SECONDES",
    lEtat.etape === "3" && lEtat.renvoi === true && /0:4[45]/.test(lEtat.attente) &&
      lEtat.bloque,
    JSON.stringify(lEtat),
  );
  //  LE RENVOI EST UN SECOND CHOIX, mais il existe : une faute de
  //  frappe dans l'adresse est la première cause d'un lien perdu. On
  //  n'attend pas les 45 secondes : on les a vues ci-dessus.
  await q.evaluate(() => {
    document.querySelector("[data-wm-carnet-renvoyer]").disabled = false;
  });
  await q.click("[data-wm-carnet-renvoyer]");
  await q.waitForTimeout(150);
  const revenu = await q.evaluate(() => ({
    formulaire: document.querySelector("[data-wm-carnet-liaison]")?.hidden === false,
    focus: document.activeElement?.id ?? null,
  }));
  dire(
    "ET LE RENVOI RAMÈNE LE CHAMP, CURSEUR DEDANS",
    revenu.formulaire === true && revenu.focus === "wm-courriel",
    JSON.stringify(revenu),
  );
  if (Deno.args.includes("--photo")) {
    //  On repart sur l'état 3 pour la photo : le renvoi vient de
    //  ramener le formulaire.
    await q.fill("#wm-courriel", "eliott@exemple.test");
    await q.click('[data-wm-carnet-liaison] button[type="submit"]');
    await q.waitForTimeout(400);
    const bloc = await q.$(".wm-carnet__dehors");
    if (bloc !== null) await bloc.screenshot({ path: "carnet-lien-parti.png" });
  }
  await q.close();
}

{
  //  ── LA LIAISON EN TROIS ÉTAPES (30 décembre) ─────────────────
  console.log("\n── LA LIAISON EN TROIS ÉTAPES ─────────────────────────");
  {
    const { q } = await monter({ laissez: null, compteDeJeu: true });
    await q.waitForTimeout(400);
    const vu = await q.evaluate(() => ({
      etape: document.querySelector("[data-wm-carnet-progres]")?.dataset.etape,
      faite: document.querySelector("[data-wm-carnet-etape-validation]")?.classList.contains(
        "wm-carnet__etape--faite",
      ),
      titre: document.querySelector("[data-wm-carnet-etape-validation-titre]")?.textContent,
      etapes: document.querySelectorAll(".wm-carnet__etapes > .wm-carnet__etape").length,
      formulaire: document.querySelector("[data-wm-carnet-liaison]")?.hidden === false,
      attente: document.querySelector("[data-wm-carnet-attente]")?.hidden === false,
    }));
    dire(
      "VALIDÉ : l'étape 1 est cochée, la barre est à 2, le formulaire est là",
      vu.etape === "2" && vu.faite === true && /validée/.test(vu.titre ?? "") &&
        vu.etapes === 3 &&
        vu.formulaire && !vu.attente,
      JSON.stringify(vu),
    );
    await q.close();
  }
  {
    const { q } = await monter({ laissez: null, compteDeJeu: false });
    await q.waitForTimeout(400);
    const vu = await q.evaluate(() => ({
      etape: document.querySelector("[data-wm-carnet-progres]")?.dataset.etape,
      formulaire: document.querySelector("[data-wm-carnet-liaison]")?.hidden === false,
      attente: document.querySelector("[data-wm-carnet-attente]")?.hidden === false,
    }));
    dire(
      "PAS ENCORE VALIDÉ : « ton carnet t'attend » à la place du formulaire",
      vu.etape === "1" && !vu.formulaire && vu.attente,
      JSON.stringify(vu),
    );
    await q.click("[data-wm-carnet-essayer]");
    await q.waitForTimeout(150);
    const ensuite = await q.evaluate(() => ({
      formulaire: document.querySelector("[data-wm-carnet-liaison]")?.hidden === false,
      etape: document.querySelector("[data-wm-carnet-progres]")?.dataset.etape,
      faite: document.querySelector("[data-wm-carnet-etape-validation]")?.classList.contains(
        "wm-carnet__etape--faite",
      ),
      focus: document.activeElement?.id,
    }));
    dire(
      "« ESSAYER QUAND MÊME » ROUVRE LE FORMULAIRE, sans écrire « validée »",
      ensuite.formulaire && ensuite.etape === "2" && ensuite.faite === false &&
        ensuite.focus === "wm-courriel",
      JSON.stringify(ensuite),
    );
    if (Deno.args.includes("--photo")) {
      await q.click("[data-wm-carnet-essayer]").catch(() => {});
    }
    await q.close();
  }
  {
    const { q } = await monter({ laissez: null });
    await q.waitForTimeout(400);
    const formulaire = await q.evaluate(() =>
      document.querySelector("[data-wm-carnet-liaison]")?.hidden === false
    );
    dire("LA BASE NE RÉPOND PAS : le formulaire, dans le doute", formulaire);
    await q.close();
  }
}

{
  //  ── LA VISITE GUIDÉE (30 décembre) ───────────────────────────
  console.log("\n── LA VISITE GUIDÉE ───────────────────────────────────");
  const { q } = await monter({ visite: true });
  const premiere = await q.evaluate(() => {
    const b = document.querySelector(".wm-visite__bulle");
    const c = document.querySelector(".wm-visite__cible");
    if (b === null || c === null) return null;
    const rb = b.getBoundingClientRect();
    const rc = c.getBoundingClientRect();
    return {
      compte: b.querySelector(".wm-visite__compte")?.textContent,
      titre: b.querySelector(".wm-visite__titre")?.textContent,
      onglet: c.dataset.wmCarnetOnglet,
      aCote: rb.left >= rc.right - 1 || rb.top >= rc.bottom - 1,
      dansLEcran: rb.left >= 0 && rb.right <= innerWidth && rb.top >= 0 &&
        rb.bottom <= innerHeight,
    };
  });
  dire(
    "À LA PREMIÈRE OUVERTURE, LA VISITE MONTRE LE DASHBOARD, BULLE À CÔTÉ",
    premiere?.compte === "1 sur 6" && premiere?.onglet === "mon-jeu" && premiere.aCote &&
      premiere.dansLEcran,
    JSON.stringify(premiere),
  );
  if (Deno.args.includes("--photo")) await q.screenshot({ path: "carnet-visite.png" });
  for (let i = 0; i < 5; i++) await q.click(".wm-visite__bouton:not(.wm-visite__bouton--doux)");
  const derniere = await q.evaluate(() => ({
    compte: document.querySelector(".wm-visite__compte")?.textContent,
    bouton: document.querySelector(".wm-visite__bouton:not(.wm-visite__bouton--doux)")
      ?.textContent,
    onglet: document.querySelector(".wm-visite__cible")?.dataset.wmCarnetOnglet,
  }));
  dire(
    "SIX ARRÊTS, LE DERNIER SUR LE POKÉDEX, ET « C'EST PARTI ! »",
    derniere.compte === "6 sur 6" && derniere.onglet === "mon-pokedex" &&
      /C'est parti/.test(derniere.bouton ?? ""),
    JSON.stringify(derniere),
  );
  await q.click(".wm-visite__bouton:not(.wm-visite__bouton--doux)");
  const fermee = await q.evaluate(() => ({
    bulle: document.querySelectorAll(".wm-visite__bulle, .wm-visite").length,
    vue: localStorage.getItem("wm.carnet.visite-vue") !== null,
    cible: document.querySelectorAll(".wm-visite__cible").length,
  }));
  dire(
    "ELLE SE FERME ET S'EN SOUVIENT",
    fermee.bulle === 0 && fermee.vue && fermee.cible === 0,
    JSON.stringify(fermee),
  );
  await q.reload();
  await q.waitForTimeout(900);
  const plus = await q.evaluate(() => document.querySelectorAll(".wm-visite__bulle").length);
  dire("ELLE NE S'IMPOSE PLUS AU RETOUR", plus === 0, String(plus));
  await q.click("[data-wm-carnet-visite]");
  await q.waitForTimeout(150);
  const revue = await q.evaluate(() =>
    document.querySelector(".wm-visite__compte")?.textContent
  );
  dire("« REVOIR LA VISITE » LA RELANCE", revue === "1 sur 6", String(revue));
  await q.keyboard.press("Escape");
  const echap = await q.evaluate(() => document.querySelectorAll(".wm-visite__bulle").length);
  dire("ÉCHAP LA FERME", echap === 0, String(echap));
  await q.close();
}

{
  //  ── CE QUI SE LIT AU CLAVIER ET AU LECTEUR D'ÉCRAN ────────────
  console.log("\n── LA STRUCTURE DE L'ACCUEIL ──────────────────────────");
  const { q } = await monter({ laissez: null });
  await q.waitForTimeout(300);
  const st = await q.evaluate(() => {
    const champ = document.querySelector("#wm-courriel");
    const foc = [...document.querySelectorAll("a[href],button,input,textarea,select")]
      .filter((e) => e.offsetParent !== null && !e.disabled);
    return {
      titres: [...document.querySelectorAll("h1,h2,h3")]
        .filter((e) => e.offsetParent !== null)
        .map((e) => e.tagName + " " + e.textContent.trim().replace(/\s+/g, " ").slice(0, 34)),
      rangDuChamp: foc.indexOf(champ) + 1,
      total: foc.length,
      //  L'AIDE EST UN TEXTE, PAS UN PLACEHOLDER : « celle de ton
      //  inscription » disparaissait au premier caractère tapé, et
      //  c'était le seul endroit qui disait QUELLE adresse.
      decritPar: champ?.getAttribute("aria-describedby"),
      aideTexte: document.getElementById(champ?.getAttribute("aria-describedby") ?? "")
        ?.textContent?.trim(),
      placeholder: champ?.getAttribute("placeholder"),
    };
  });
  dire(
    "LES DEUX ENCADRÉS ONT DE VRAIS TITRES — ils étaient en <p>",
    st.titres.filter((t) => t.startsWith("H3")).length === 2,
    JSON.stringify(st.titres),
  );
  dire(
    "L'AIDE DU CHAMP EST UN TEXTE LIÉ, PAS UN PLACEHOLDER",
    st.decritPar === "wm-courriel-aide" &&
      (st.aideTexte ?? "").includes("inscription") && st.placeholder === null,
    JSON.stringify({
      decritPar: st.decritPar,
      aide: st.aideTexte,
      placeholder: st.placeholder,
    }),
  );
  //  LE CHAMP ÉTAIT LA SEIZIÈME TABULATION SUR DIX-HUIT, pour la
  //  seule action possible de la page. Les huit onglets morts sont
  //  partis ; il doit être bien plus près.
  dire(
    "ET LE CHAMP SE TROUVE SANS TRAVERSER LA PAGE",
    st.rangDuChamp > 0 && st.rangDuChamp <= 9,
    `${st.rangDuChamp}ᵉ tabulation sur ${st.total}`,
  );
  //  ── LE LIEN D'ÉVITEMENT MANQUAIT TOUT À FAIT ──────────────────
  //
  //  `module-navigation.ts` en pose un sur les pages du forum, en
  //  cherchant `#main-content`, `#page-body` ou `#content-main`. La
  //  page du carnet n'est pas un gabarit ModernBB : elle n'en porte
  //  aucun, donc elle n'avait pas de lien du tout.
  //
  //  ET LA CIBLE DOIT PRENDRE LE FOCUS, pas seulement défiler : sans
  //  `tabindex="-1"` dessus, la tabulation suivante repart du haut de
  //  la page et le lien n'a rien évité.
  //  ── ET IL NE SE VOIT PAS TANT QU'ON NE TABULE PAS DESSUS ──────
  //
  //  Le premier jet ne mesurait que la présence et le focus, et le
  //  lien s'affichait en permanence en haut de la page : il était
  //  posé HORS de `#modernbb`, où aucune de nos règles ne le visait.
  //  Un harnais qui vérifie qu'une chose existe sans regarder où elle
  //  est ne vérifie pas grand-chose.
  const saut = await q.evaluate(() => {
    const lien = document.getElementById("wm-evitement");
    if (lien === null) return { lien: false };
    const repos = lien.getBoundingClientRect();
    lien.focus();
    const tenu = lien.getBoundingClientRect();
    lien.click();
    const cible = document.getElementById("wm-carnet-corps");
    return {
      lien: true,
      vise: lien.getAttribute("href"),
      cibleFocalisable: cible?.getAttribute("tabindex") === "-1",
      focusDansLeCorps: cible !== null && cible.contains(document.activeElement),
      //  DANS LE CADRE : sans ça, aucune de nos règles ne l'atteint.
      dansLeCadre: lien.closest("#modernbb") !== null,
      //  AU REPOS IL EST AU-DESSUS DE L'ÉCRAN, au focus il redescend.
      basAuRepos: Math.round(repos.bottom),
      hautAuFocus: Math.round(tenu.top),
    };
  });
  dire(
    "LA PAGE A UN LIEN D'ÉVITEMENT, ET IL DONNE VRAIMENT LE FOCUS",
    saut.lien === true && saut.vise === "#wm-carnet-corps" &&
      saut.cibleFocalisable === true && saut.focusDansLeCorps === true,
    JSON.stringify(saut),
  );
  dire(
    "ET IL NE SE VOIT QU'AU CLAVIER — hors de l'écran au repos",
    saut.dansLeCadre === true && saut.basAuRepos <= 0 && saut.hautAuFocus >= 0,
    JSON.stringify({
      dansLeCadre: saut.dansLeCadre,
      basAuRepos: saut.basAuRepos,
      hautAuFocus: saut.hautAuFocus,
    }),
  );
  await q.close();
}

// ── 7 bis · La page des RP reprise, 20 novembre ─────────────────────

const COMPAGNONS = [
  { sujet_id: 996, pseudo: "Murphy" },
  { sujet_id: 996, pseudo: "Eliott Vanner" },
  { sujet_id: 977, pseudo: "Linus Armstrong" },
];

//  ── LES INVITÉS DU DÉCOR (0066) ───────────────────────────────────
//
//  Trois cas en trois lignes, et le troisième est celui qui compte :
//
//  · `1200` est une carte PRÉVUE, où personne n'a posté. C'est le cas
//    que Callista décrit — « si la personne n'a pas encore répondu » ;
//  · `977` a déjà Linus relevé, donc l'invité s'y AJOUTE ;
//  · `996` a « murphy » en minuscules alors que la relève a relevé
//    « Murphy ». Il ne doit paraître QU'UNE FOIS : quand l'invité finit
//    par poster, les deux listes le portent, et « avec Murphy, murphy »
//    serait le symptôme.
const INVITES = [
  { sujet_id: 1200, pseudo: "Erin Kavanagh" },
  { sujet_id: 977, pseudo: "Wren Sallow" },
  { sujet_id: 996, pseudo: "murphy" },
];

{
  //  ── LA CARTE DIT OÙ, AVEC QUI, ET MÈNE AU SUJET ─────────────────
  //
  //  Trois demandes du 20 novembre, mesurées ensemble parce qu'elles
  //  vivent sur la même carte.
  const { q } = await monter({ lesRp: RP, lesCompagnons: COMPAGNONS });
  await q.click('[data-wm-carnet-onglet="mes-rp"]');
  await q.click('[data-wm-rp-vue="tableau"]');
  await q.waitForTimeout(400);
  const vu = await q.evaluate(() => {
    const carte = document.querySelector('[data-wm-rp-carte="996"]');
    if (carte === null) return null;
    const lien = carte.querySelector("a.wm-rp__carte-titre");
    return {
      titreEstUnLien: lien !== null,
      mene: lien?.getAttribute("href") ?? "",
      //  0173 · UN LIEU DE RHODE SE DIT PAR SA PHOTO ET SON NOM ; le tag
      //  de famille reste pour un forum que la carte ne dessine pas.
      ou: carte.querySelector(".wm-rp__photo-nom")?.textContent ?? "",
      photo: carte.querySelector(".wm-rp__carte-photo")?.style.backgroundImage ?? "",
      avec: carte.querySelector(".wm-rp__pile")?.getAttribute("aria-label") ?? "",
    };
  });
  dire(
    "LE TITRE DE LA CARTE EST UN LIEN QUI MÈNE AU DERNIER MESSAGE",
    vu !== null && vu.titreEstUnLien && vu.mene === "/t996-#15582",
    JSON.stringify(vu),
  );
  dire(
    "ET LE LIEU SE DÉDUIT DU FORUM, AVEC SA PHOTO, sans rien demander au joueur",
    vu?.ou === "Montagnes Embrumées" && /montagnes-embrumees\.jpg/.test(vu?.photo ?? ""),
    JSON.stringify({ ou: vu?.ou, photo: vu?.photo }),
  );
  dire(
    "ET LES COMPAGNONS S'AFFICHENT — SOI-MÊME EXCLU",
    //  La relève range TOUS les participants, celui qui lit compris.
    //  « avec Eliott Vanner » sur la carte d'Eliott serait un défaut.
    vu?.avec === "avec Murphy",
    JSON.stringify({ avec: vu?.avec }),
  );

  const ville = await q.evaluate(() =>
    document.querySelector('[data-wm-rp-carte="977"] .wm-rp__photo-nom')?.textContent ?? ""
  );
  dire("UNE VILLE A SA PHOTO AUSSI", ville === "Phenacit", `lieu : « ${ville} »`);

  //  UN FORUM INCONNU N'A PAS DE TAG, et c'est voulu : un tag absent
  //  se remarque et se corrige, un tag faux se croit.
  const inconnu = await q.evaluate(() =>
    document.querySelector('[data-wm-rp-carte="1200"] .wm-rp__tag') === null
  );
  dire("ET UN FORUM INCONNU N'EN A PAS", inconnu === true, String(inconnu));
  await q.close();
}

{
  //  ── LES SIX COLONNES, DANS L'ORDRE DEMANDÉ ──────────────────────
  //
  //  « Mes rps : la première colonne : prévu. et ensuite, en cours. »
  //  Et « rajoute la colonne des rps solo ». Et, le 23 novembre, « il
  //  faudrait aussi une colonne abandonné » — placée AVANT les
  //  clôturés, parce que l'ordre de la liste est l'ordre de la lecture :
  //  de l'intention vers la fin.
  const { q } = await monter({ lesRp: RP, lesCompagnons: COMPAGNONS });
  await q.click('[data-wm-carnet-onglet="mes-rp"]');
  await q.click('[data-wm-rp-vue="tableau"]');
  await q.waitForTimeout(400);
  const colonnes = await q.evaluate(() =>
    [...document.querySelectorAll("[data-wm-rp-colonne]")]
      .map((c) => c.getAttribute("data-wm-rp-colonne"))
  );
  dire(
    "LES COLONNES SONT DANS L'ORDRE, LE SOLO ET L'ABANDON COMPRIS",
    JSON.stringify(colonnes) ===
      JSON.stringify(["prevu", "en-cours", "solo", "en-pause", "abandonne", "cloture"]),
    JSON.stringify(colonnes),
  );

  //  ── ELLES DÉFILENT AU LIEU DE SE SERRER ─────────────────────────
  //
  //  Avec `flex: 1 1`, cinq colonnes se partageaient la place et
  //  tombaient à deux mots par ligne. On mesure que la rangée déborde
  //  VRAIMENT, pas que la règle est écrite.
  const glisse = await q.evaluate(() => {
    const t = document.querySelector("[data-wm-rp-tableau]");
    if (t === null) return null;
    const c = getComputedStyle(t);
    return {
      deborde: t.scrollWidth > t.clientWidth,
      largeurColonne: Math.round(
        document.querySelector("[data-wm-rp-colonne]")?.getBoundingClientRect().width ?? 0,
      ),
      defile: c.overflowX,
    };
  });
  dire(
    "ET LA RANGÉE DÉFILE AU LIEU DE SERRER LES COLONNES PLEINES",
    //  0173 · LES VIDES SE REPLIENT EN BANDE : la rangée ne déborde plus
    //  forcément, mais une colonne pleine ne se serre toujours pas.
    glisse !== null && glisse.defile === "auto" && glisse.largeurColonne >= 200,
    JSON.stringify(glisse),
  );
  await q.close();
}

{
  //  ── LA COLONNE DES CLÔTURÉS SE REPLIE, PAR LE PANNEAU ───────────
  //
  //  « Si on peut choisir quelles colonnes afficher, tu n'es plus obligé
  //  de mettre celui qui est tout à droite. » — 23 novembre.
  //
  //  CE BLOC MESURAIT UN INTERRUPTEUR qui n'existe plus. Les clôturés
  //  sont la sixième ligne du panneau, comme les cinq autres : ce qu'il
  //  reste à tenir, c'est que le repli marche ET qu'il ne replie qu'eux.
  const { q, appels } = await monter({ lesRp: RP, lesCompagnons: COMPAGNONS });
  await q.click('[data-wm-carnet-onglet="mes-rp"]');
  await q.click('[data-wm-rp-vue="tableau"]');
  await q.click('[data-wm-rp-vue="tableau"]');
  await q.waitForTimeout(400);
  const compter = () =>
    q.evaluate(() => document.querySelectorAll("[data-wm-rp-colonne]").length);
  const avant = await compter();
  await q.evaluate(() =>
    document.querySelector('[data-wm-rp-colonne-montree="cloture"]').click()
  );
  await q.waitForTimeout(250);
  const apres = await compter();
  const reste = await q.evaluate(() =>
    document.querySelector('[data-wm-rp-colonne="cloture"]') === null &&
    document.querySelector('[data-wm-rp-colonne="en-cours"]') !== null
  );
  dire(
    "ON REPLIE LES CLÔTURÉS, ET SEULEMENT EUX",
    avant === 6 && apres === 5 && reste === true,
    JSON.stringify({ avant, apres, reste }),
  );
  //  ── ET LE CHOIX S'ÉCRIT EN BASE, PLUS DANS `localStorage` ───────
  //
  //  C'est le gain du retrait, en plus d'un contrôle de moins : le choix
  //  suit le joueur d'un appareil à l'autre. L'interrupteur gardait le
  //  sien en local, et un joueur qui cachait les clôturés sur son
  //  téléphone les retrouvait sur son ordinateur.
  const ecrit = appels.filter((a) => a.ou === "POST-nom").at(-1);
  dire(
    "ET LE CHOIX S'ÉCRIT EN BASE, pour qu'il suive le joueur d'un appareil à l'autre",
    ecrit !== undefined && ecrit.corps.etat === "cloture" &&
      ecrit.corps.montree === false,
    JSON.stringify(ecrit),
  );
  //  ── IL N'Y A PLUS D'INTERRUPTEUR DU TOUT ───────────────────────
  //
  //  La mesure la plus utile de ce bloc : un contrôle retiré du markup
  //  mais oublié dans le CSS ou dans le script laisse un bouton mort
  //  quelque part. Celle-ci refuse les deux.
  const plusDeBascule = await q.evaluate(() => ({
    bouton: document.querySelector("[data-wm-rp-clotures]") === null,
    piste: document.querySelector(".wm-rp__bascule-piste") === null,
  }));
  dire(
    "L'INTERRUPTEUR DES CLÔTURÉS N'EST PLUS DANS LA PAGE",
    plusDeBascule.bouton === true && plusDeBascule.piste === true,
    JSON.stringify(plusDeBascule),
  );
  await q.close();
}

{
  //  ── LES TROIS CONTRÔLES NE SE RESSEMBLENT PLUS ──────────────────
  //
  //  « Il me faut une vraie différence visuelle entre les onglets
  //  tableau & liste (ajoute une icône d'ailleurs). » — 23 novembre.
  //
  //  LE DÉFAUT N'ÉTAIT PAS LA COULEUR : les vues, les filtres et la
  //  bascule portaient la MÊME classe, donc la même pastille. Ce bloc
  //  mesure qu'ils ont trois formes, pas trois teintes.
  const { q } = await monter({ lesRp: RP, lesCompagnons: COMPAGNONS });
  await q.click('[data-wm-carnet-onglet="mes-rp"]');
  await q.click('[data-wm-rp-vue="tableau"]');
  await q.waitForTimeout(400);

  const vues = await q.evaluate(() => {
    const b = [...document.querySelectorAll("[data-wm-rp-vue]")];
    const piste = document.querySelector(".wm-rp__vues");
    return {
      combien: b.length,
      //  AUCUNE N'EST UNE PASTILLE DE FILTRE : c'était tout le défaut.
      pastille: b.some((x) => x.classList.contains("wm-boites__onglet")),
      icones: b.filter((x) => x.querySelector("svg") !== null).length,
      mots: b.map((x) => x.querySelector(".wm-rp__vue-mot")?.textContent?.trim()),
      //  ET UNE SEULE PISTE AUTOUR DES DEUX, qui porte le contour.
      pisteUnique: piste !== null &&
        getComputedStyle(piste).borderTopWidth !== "0px",
      icone: (() => {
        const svg = b[0]?.querySelector("svg");
        const r = svg?.getBoundingClientRect();
        return r === undefined ? null : Math.round(r.width);
      })(),
    };
  });
  dire(
    "CHAQUE VUE PORTE SON ICÔNE, ET AUCUNE N'EST UNE PASTILLE DE FILTRE",
    vues.combien === 2 && vues.pastille === false && vues.icones === 2 &&
      JSON.stringify(vues.mots) === JSON.stringify(["Le fil", "Tableau"]),
    JSON.stringify(vues),
  );
  dire(
    "LES DEUX SEGMENTS SONT DANS UNE SEULE PISTE, et l'icône ne s'écrase pas",
    vues.pisteUnique === true && vues.icone !== null && vues.icone >= 14,
    `piste : ${vues.pisteUnique}, icône : ${vues.icone} px`,
  );

  //  ── LE SEGMENT ACTIF EST EN RELIEF, PAS REMPLI D'ACCENT ─────────
  //
  //  L'accent rempli est la marque des FILTRES. S'en servir aussi ici
  //  nous ramènerait au défaut qu'on vient de corriger.
  const ecart = await q.evaluate(() => {
    const actif = document.querySelector('[data-wm-rp-vue][aria-pressed="true"]');
    const libre = document.querySelector('[data-wm-rp-vue][aria-pressed="false"]');
    const pastille = document.querySelector('[data-wm-rp-filtre][aria-pressed="true"]');
    return {
      actif: getComputedStyle(actif).backgroundColor,
      libre: getComputedStyle(libre).backgroundColor,
      ombre: getComputedStyle(actif).boxShadow,
      filtre: pastille === null ? null : getComputedStyle(pastille).backgroundColor,
    };
  });
  dire(
    "LE SEGMENT ACTIF SE DISTINGUE PAR SON FOND ET SON RELIEF",
    ecart.actif !== ecart.libre && ecart.ombre !== "none",
    JSON.stringify(ecart),
  );

  //  ── 0173 · LA BARRE : les vues à gauche, le reste à droite ──────
  //
  //  Les vues ferment la gauche ; la recherche et « + un RP » partent à
  //  droite ; le panneau des colonnes ne vient qu'avec le tableau, entre
  //  les deux.
  await q.click('[data-wm-rp-vue="tableau"]');
  await q.waitForTimeout(200);
  const place = await q.evaluate(() => {
    const barre = document.querySelector(".wm-rp__barre").getBoundingClientRect();
    const vues = document.querySelector(".wm-rp__vues").getBoundingClientRect();
    const colonnes = document.querySelector(".wm-rp__colonnes").getBoundingClientRect();
    const plus = document.querySelector("[data-wm-rp-ajout-ouvrir]").getBoundingClientRect();
    const cherche = document.querySelector("[data-wm-rp-cherche]").getBoundingClientRect();
    return {
      plusADroite: Math.round(barre.right - plus.right) <= 2,
      chercheAvantPlus: cherche.right <= plus.left,
      colonnesApresLesVues: colonnes.left > vues.right,
      ecart: Math.round(colonnes.left - vues.right),
    };
  });
  dire(
    "LA BARRE : LES VUES À GAUCHE, LA RECHERCHE ET « + UN RP » À DROITE, LES COLONNES ENTRE",
    place.plusADroite && place.chercheAvantPlus && place.colonnesApresLesVues &&
      place.ecart >= 24,
    JSON.stringify(place),
  );
  await q.close();
}

{
  //  ── L'AIDE SORT DU TEXTE ────────────────────────────────────────
  //
  //  « Tous les boutons, tu les mets en bas à droite. Pour pas que ça
  //  gêne la lecture. Et au clic, ça ouvre un panneau à droite. »
  const { q } = await monter({ lesRp: RP, lesCompagnons: COMPAGNONS });
  await q.click('[data-wm-carnet-onglet="mes-rp"]');
  await q.click('[data-wm-rp-vue="tableau"]');
  await q.waitForTimeout(400);
  const bouton = await q.evaluate(() => {
    const b = document.querySelector('[data-wm-carnet-page="mes-rp"] [data-wm-tuto-ouvrir]');
    if (b === null) return null;
    const r = b.getBoundingClientRect();
    const c = getComputedStyle(b);
    return {
      fixe: c.position,
      //  EN BAS À DROITE, mesuré : à moins de 80 px des deux bords.
      duBasDroit: [
        Math.round(globalThis.innerWidth - r.right),
        Math.round(globalThis.innerHeight - r.bottom),
      ],
      ouvert: b.getAttribute("aria-expanded"),
      //  LE PANNEAU SE TROUVE PAR SON ID : il y en a huit à la racine
      //  du document depuis que `brancherLeTuto` les y déplace, et le
      //  premier venu n'est pas forcément celui de cette page.
      panneauCache: document.getElementById(b.getAttribute("aria-controls"))?.hidden === true,
    };
  });
  dire(
    "LE BOUTON D'AIDE EST FIXE, EN BAS À DROITE, ET LE PANNEAU EST FERMÉ",
    bouton !== null && bouton.fixe === "fixed" && bouton.ouvert === "false" &&
      bouton.panneauCache === true && bouton.duBasDroit.every((d) => d >= 0 && d < 80),
    JSON.stringify(bouton),
  );

  await q.click('[data-wm-carnet-page="mes-rp"] [data-wm-tuto-ouvrir]');
  await q.waitForTimeout(250);
  const ouvert = await q.evaluate(() => {
    const b = document.querySelector('[data-wm-carnet-page="mes-rp"] [data-wm-tuto-ouvrir]');
    const p = document.getElementById(b?.getAttribute("aria-controls") ?? "");
    if (p === null) return null;
    const r = p.getBoundingClientRect();
    return {
      visible: p.hidden === false,
      //  À DROITE : son bord droit touche celui de la fenêtre.
      colleADroite: Math.round(globalThis.innerWidth - r.right) <= 2,
      //  ET LE FOCUS EST DEDANS, sinon le clavier reste derrière.
      focusDedans: p.contains(document.activeElement),
      dit: p.getAttribute("aria-expanded"),
    };
  });
  dire(
    "AU CLIC, IL OUVRE UN PANNEAU À DROITE, ET LE FOCUS Y ENTRE",
    ouvert !== null && ouvert.visible && ouvert.colleADroite && ouvert.focusDedans,
    JSON.stringify(ouvert),
  );

  await q.keyboard.press("Escape");
  await q.waitForTimeout(250);
  const referme = await q.evaluate(() => ({
    cache: document.getElementById(
      document.querySelector('[data-wm-carnet-page="mes-rp"] [data-wm-tuto-ouvrir]')
        ?.getAttribute("aria-controls") ?? "",
    )?.hidden === true,
    //  ET LE FOCUS REVIENT SUR LE BOUTON : sans ça on referme et on se
    //  retrouve en haut du document, loin de ce qu'on lisait.
    focusSurLeBouton: document.activeElement?.hasAttribute("data-wm-tuto-ouvrir") === true,
  }));
  dire(
    "ÉCHAP LE REFERME, ET LE FOCUS REVIENT SUR LE BOUTON",
    referme.cache === true && referme.focusSurLeBouton === true,
    JSON.stringify(referme),
  );
  await q.close();
}

{
  //  ── CHACUN NOMME SES COLONNES ───────────────────────────────────
  //
  //  « L'idée était de changer le nom de la colonne, que chacun puisse
  //  la personnaliser. C'est possible ? » — 20 novembre.
  const { q, appels } = await monter({
    lesRp: RP,
    lesCompagnons: COMPAGNONS,
    lesNomsDeColonnes: [{ etat: "prevu", nom: "À lancer" }],
  });
  await q.click('[data-wm-carnet-onglet="mes-rp"]');
  await q.click('[data-wm-rp-vue="tableau"]');
  await q.waitForTimeout(400);

  const lu = await q.evaluate(() => ({
    prevu: document.querySelector('[data-wm-rp-renommer="prevu"]')?.textContent ?? "",
    encours: document.querySelector('[data-wm-rp-renommer="en-cours"]')?.textContent ?? "",
  }));
  dire(
    "LE NOM GARDÉ S'AFFICHE, ET LES AUTRES GARDENT LE LEUR",
    lu.prevu === "À lancer" && lu.encours === "en cours",
    JSON.stringify(lu),
  );

  //  LA CLÉ NE BOUGE PAS AVEC L'ÉTIQUETTE : c'est tout le pari de la
  //  0059. Si l'attribut suivait le nom, un dépôt écrirait « À lancer »
  //  dans `etat` et la contrainte le refuserait.
  const clefTenue = await q.evaluate(() =>
    document.querySelector('[data-wm-rp-colonne="prevu"]') !== null
  );
  dire(
    "ET LA CLÉ DE LA COLONNE RESTE `prevu`, quoi qu'on ait écrit dessus",
    clefTenue === true,
    JSON.stringify({ clefTenue }),
  );

  //  ── ON RENOMME ──────────────────────────────────────────────────
  await q.click('[data-wm-rp-renommer="en-cours"]');
  await q.waitForTimeout(150);
  const enEdition = await q.evaluate(() => {
    const c = document.querySelector(".wm-rp__colonne-champ");
    return { la: c !== null, focus: c === document.activeElement, dit: c?.value ?? "" };
  });
  dire(
    "AU CLIC, LE NOM DEVIENT UN CHAMP QUI A LE FOCUS",
    enEdition.la && enEdition.focus && enEdition.dit === "en cours",
    JSON.stringify(enEdition),
  );

  await q.fill(".wm-rp__colonne-champ", "Ça tourne");
  await q.keyboard.press("Enter");
  await q.waitForTimeout(300);
  const ecrit = appels.filter((a) => a.ou === "POST-nom");
  dire(
    "ENTRÉE L'ENREGISTRE — UN UPSERT, PARCE QUE LA LIGNE PEUT NE PAS EXISTER",
    ecrit.length === 1 && ecrit[0].corps.etat === "en-cours" &&
      ecrit[0].corps.nom === "Ça tourne" &&
      ecrit[0].prefere.includes("merge-duplicates"),
    JSON.stringify(ecrit),
  );
  const repeint = await q.evaluate(() =>
    document.querySelector('[data-wm-rp-renommer="en-cours"]')?.textContent ?? ""
  );
  dire(
    "ET LA COLONNE PORTE LE NOUVEAU NOM SANS RECHARGER",
    repeint === "Ça tourne",
    JSON.stringify({ repeint }),
  );

  //  ── LE VIDE REMET LE MOT D'ORIGINE ──────────────────────────────
  //
  //  On EFFACE la ligne au lieu d'y écrire « en cours » : le jour où ce
  //  mot change dans ETATS, une colonne jamais renommée doit suivre.
  await q.click('[data-wm-rp-renommer="en-cours"]');
  await q.waitForTimeout(150);
  await q.fill(".wm-rp__colonne-champ", "   ");
  await q.keyboard.press("Enter");
  await q.waitForTimeout(300);
  const efface = appels.filter((a) => a.ou === "DELETE-nom");
  const revenu = await q.evaluate(() =>
    document.querySelector('[data-wm-rp-renommer="en-cours"]')?.textContent ?? ""
  );
  dire(
    "UN NOM VIDE EFFACE LA LIGNE ET REND SON MOT À LA COLONNE",
    efface.length === 1 && efface[0].ou_quoi.includes("etat=eq.en-cours") &&
      revenu === "en cours",
    JSON.stringify({ efface, revenu }),
  );

  //  ── ÉCHAP N'ÉCRIT RIEN ──────────────────────────────────────────
  const avant = appels.filter((a) => a.ou.endsWith("-nom")).length;
  await q.click('[data-wm-rp-renommer="prevu"]');
  await q.waitForTimeout(150);
  await q.fill(".wm-rp__colonne-champ", "Jamais écrit");
  await q.keyboard.press("Escape");
  await q.waitForTimeout(300);
  const apres = appels.filter((a) => a.ou.endsWith("-nom")).length;
  const intact = await q.evaluate(() =>
    document.querySelector('[data-wm-rp-renommer="prevu"]')?.textContent ?? ""
  );
  dire(
    "ÉCHAP ABANDONNE : RIEN N'EST ÉCRIT, ET LE NOM NE BOUGE PAS",
    apres === avant && intact === "À lancer",
    JSON.stringify({ avant, apres, intact }),
  );
  await q.close();
}

{
  //  ── UNE CARTE EN GRAND, ET SA DESCRIPTION ───────────────────────
  //
  //  « Dans chaque card, pouvoir l'afficher en grand et mettre une
  //  description. »
  const AVEC_MOT = RP.map((l) =>
    l.sujet_id === 996 ? { ...l, description: "Finir la descente avant la nuit." } : l
  );
  const { q, appels } = await monter({ lesRp: AVEC_MOT, lesCompagnons: COMPAGNONS });
  await q.click('[data-wm-carnet-onglet="mes-rp"]');
  await q.click('[data-wm-rp-vue="tableau"]');
  await q.waitForTimeout(400);

  const ferme = await q.evaluate(() =>
    document.querySelector("[data-wm-rp-grand]")?.open === false
  );
  dire(
    "LE DIALOGUE EST FERMÉ TANT QU'ON NE L'OUVRE PAS",
    ferme === true,
    JSON.stringify({ ferme }),
  );

  await q.click('[data-wm-rp-ouvrir="996"]');
  await q.waitForTimeout(250);
  const ouvert = await q.evaluate(() => {
    const d = document.querySelector("[data-wm-rp-grand]");
    if (d === null) return null;
    return {
      ouvert: d.open,
      titre: d.querySelector("[data-wm-rp-grand-titre]")?.textContent ?? "",
      mene: d.querySelector("[data-wm-rp-grand-titre]")?.getAttribute("href") ?? "",
      tag: d.querySelector(".wm-rp__tag")?.textContent ?? "",
      ou: d.querySelector(".wm-rp__carte-ou")?.textContent ?? "",
      avec: d.querySelector("[data-wm-rp-grand-avec]")?.textContent ?? "",
      extrait: d.querySelector("[data-wm-rp-grand-extrait]")?.textContent ?? "",
      mot: d.querySelector("[data-wm-rp-grand-description]")?.value ?? "",
      //  LE DIALOGUE MODAL ENFERME LE FOCUS : c'est pour ça qu'on
      //  prend <dialog> et pas une couche à nous.
      focusDedans: d.contains(document.activeElement),
    };
  });
  dire(
    "IL S'OUVRE SUR LE BON RP, AVEC SON LIEU, SES COMPAGNONS ET SON EXTRAIT",
    ouvert !== null && ouvert.ouvert === true &&
      ouvert.titre === "La brume ne lève pas" && ouvert.mene === "/t996-#15582" &&
      ouvert.tag === "zone sauvage" && ouvert.ou === "Montagnes Embrumées" &&
      ouvert.avec === "avec Murphy" && ouvert.extrait === "Le vent se lève." &&
      ouvert.focusDedans === true,
    JSON.stringify(ouvert),
  );
  dire(
    "ET LA DESCRIPTION DÉJÀ ÉCRITE EST DANS LE CHAMP",
    ouvert?.mot === "Finir la descente avant la nuit.",
    JSON.stringify({ mot: ouvert?.mot }),
  );

  //  LE BOUTON DIT « ENREGISTRER » — « quand on ajoute la description :
  //  tu peux mettre "enregistrer" plutôt ? », 20 novembre. « Garder »
  //  dit qu'on ne jette pas ; « Enregistrer » dit qu'on écrit.
  const motDuBouton = await q.evaluate(() => ({
    bouton: document.querySelector("[data-wm-rp-grand-garder]")?.textContent?.trim() ?? "",
  }));
  dire(
    "LE BOUTON DE LA DESCRIPTION DIT « ENREGISTRER »",
    motDuBouton.bouton === "Enregistrer",
    JSON.stringify(motDuBouton),
  );

  await q.fill("[data-wm-rp-grand-description]", "On repart au matin.");
  await q.click("[data-wm-rp-grand-garder]");
  await q.waitForTimeout(300);
  const ditApres = await q.evaluate(() =>
    document.querySelector("[data-wm-rp-grand-dit]")?.textContent?.trim() ?? ""
  );
  dire(
    "ET IL LE CONFIRME DANS LE MÊME MOT",
    ditApres === "Enregistré.",
    JSON.stringify({ dit: ditApres }),
  );
  const garde = appels.filter((a) => a.ou === "PATCH-rp" && "description" in a.corps);
  dire(
    "ENREGISTRER N'ÉCRIT QUE LA DESCRIPTION, ET SUR LE BON SUJET",
    garde.length === 1 && garde[0].corps.description === "On repart au matin." &&
      Object.keys(garde[0].corps).length === 1 &&
      garde[0].ou_quoi.includes("sujet_id=eq.996"),
    JSON.stringify(garde),
  );

  //  ET ELLE RESTE APRÈS FERMETURE : la ligne en mémoire a été mise à
  //  jour, donc rouvrir ne doit pas rendre l'ancien texte.
  await q.keyboard.press("Escape");
  await q.waitForTimeout(200);
  await q.click('[data-wm-rp-ouvrir="996"]');
  await q.waitForTimeout(250);
  const rouvert = await q.evaluate(() =>
    document.querySelector("[data-wm-rp-grand-description]")?.value ?? ""
  );
  dire(
    "ET ROUVRIR REND CE QU'ON VIENT D'ÉCRIRE, pas ce qu'il y avait avant",
    rouvert === "On repart au matin.",
    JSON.stringify({ rouvert }),
  );
  await q.close();
}

// ── 7 ter · La barre latérale se replie, 20 novembre ────────────────

{
  //  « La barre latérale : on doit pouvoir la fermer. Ajoute aussi des
  //  icônes à côté de chaque onglet. Quand on ferme la barre latérale,
  //  on a que les icônes d'affichées. »
  const { q } = await monter();
  await q.waitForTimeout(300);

  const icones = await q.evaluate(() =>
    [...document.querySelectorAll("[data-wm-carnet-onglet]")].map((a) => ({
      clef: a.getAttribute("data-wm-carnet-onglet"),
      icone: a.querySelector("svg.wm-carnet__icone") !== null,
      mot: a.querySelector(".wm-carnet__onglet-mot")?.textContent?.trim() ?? "",
    }))
  );
  dire(
    "CHAQUE ONGLET PORTE UNE ICÔNE ET SON MOT",
    icones.length === 8 && icones.every((o) => o.icone && o.mot !== ""),
    JSON.stringify(icones),
  );

  //  L'ICÔNE NE RÉTRÉCIT PAS. Mesurée et pas déduite du CSS : une
  //  largeur de 60 px sur un enfant de flex sans `flex: 0 0 auto`
  //  l'écrase à deux pixels, et la barre repliée devient une colonne
  //  de traits. C'est la faute que cette mesure attrape.
  const dessine = await q.evaluate(() => {
    const i = document.querySelector("[data-wm-carnet-onglet] svg.wm-carnet__icone");
    const r = i?.getBoundingClientRect();
    return r === undefined ? null : { l: Math.round(r.width), h: Math.round(r.height) };
  });
  dire(
    "ET ELLE EST VRAIMENT DESSINÉE, pas écrasée à deux pixels",
    dessine !== null && dessine.l >= 14 && dessine.h >= 14,
    JSON.stringify(dessine),
  );

  const avant = await q.evaluate(() => ({
    large: Math.round(
      document.querySelector("[data-wm-carnet-barre]").getBoundingClientRect().width,
    ),
    ouverte: document.querySelector("[data-wm-carnet-replier]")
      ?.getAttribute("aria-expanded"),
    motVisible: document.querySelector(".wm-carnet__onglet-mot")?.offsetParent !== null,
  }));
  dire(
    "LA BARRE EST OUVERTE AU DÉPART — c'est l'état où l'on sait lire",
    avant.large > 200 && avant.ouverte === "true" && avant.motVisible === true,
    JSON.stringify(avant),
  );

  await q.click("[data-wm-carnet-replier]");
  await q.waitForTimeout(200);
  const apres = await q.evaluate(() => ({
    large: Math.round(
      document.querySelector("[data-wm-carnet-barre]").getBoundingClientRect().width,
    ),
    ouverte: document.querySelector("[data-wm-carnet-replier]")
      ?.getAttribute("aria-expanded"),
    motVisible: document.querySelector(".wm-carnet__onglet-mot")?.offsetParent !== null,
    //  LES ONGLETS RESTENT TOUS LÀ, ET CLIQUABLES : replier n'est pas
    //  cacher. Une barre vidée obligerait à la rouvrir pour changer
    //  d'onglet, un clic de plus à chaque fois.
    onglets: document.querySelectorAll("[data-wm-carnet-onglet]").length,
    icones: [...document.querySelectorAll("[data-wm-carnet-onglet] svg.wm-carnet__icone")]
      .filter((i) => i.getBoundingClientRect().width >= 14).length,
  }));
  dire(
    "REPLIÉE, IL NE RESTE QUE LES ICÔNES — ET ELLES Y SONT TOUTES LES SEPT",
    apres.large <= 80 && apres.ouverte === "false" && apres.motVisible === false &&
      apres.onglets === 8 && apres.icones === 8,
    JSON.stringify(apres),
  );

  //  ET ON PEUT ENCORE CHANGER D'ONGLET : c'est tout l'intérêt de
  //  replier au lieu de cacher.
  await q.click('[data-wm-carnet-onglet="mon-sac"]');
  await q.waitForTimeout(250);
  const navigue = await q.evaluate(() => ({
    page: [...document.querySelectorAll("[data-wm-carnet-page]")]
      .filter((p) => p.hidden === false)
      .map((p) => p.getAttribute("data-wm-carnet-page")),
    toujoursRepliee:
      document.querySelector("[data-wm-carnet-barre]")?.hasAttribute("data-wm-repliee") ===
        true,
  }));
  dire(
    "BARRE REPLIÉE, ON CHANGE QUAND MÊME D'ONGLET",
    navigue.page.length === 1 && navigue.page[0] === "mon-sac" &&
      navigue.toujoursRepliee === true,
    JSON.stringify(navigue),
  );

  await q.click("[data-wm-carnet-replier]");
  await q.waitForTimeout(200);
  const rouverte = await q.evaluate(() => ({
    large: Math.round(
      document.querySelector("[data-wm-carnet-barre]").getBoundingClientRect().width,
    ),
    garde: (() => {
      try {
        return globalThis.localStorage.getItem("wm-carnet-barre");
      } catch {
        return "inaccessible";
      }
    })(),
  }));
  dire(
    "UN SECOND APPUI LA ROUVRE, ET LE CHOIX EST GARDÉ EN LOCAL",
    rouverte.large > 200 && rouverte.garde === "ouverte",
    JSON.stringify(rouverte),
  );
  await q.close();
}

// ── 7 quater · Les SMS et le récap de butin, 20 novembre ────────────

{
  //  ── LES CONVERSATIONS DU MESSENGER QUITTENT LE TABLEAU ──────────
  //
  //  « Il faudrait aussi un endroit qui récapitule toutes les
  //  conversations sms de son personnage » · « les sms = le messenger.
  //  ça fonctionnera un peu comme les rps du coup. »
  const AVEC_SMS = [
    ...RP,
    {
      sujet_id: 400,
      titre: "Tu es où ?",
      //  1, C'EST LE MESSENGER — `data/forums.json`, famille « sms ».
      forum_id: 1,
      forum_nom: "Messenger",
      reponses: 12,
      dernier_le: "2026-11-19T21:10:00Z",
      dernier_auteur: "Murphy",
      dernier_message: 15700,
      extrait: "J'arrive.",
      etat: "en-cours",
      ordre: 0,
    },
  ];
  //  ET UN COMPAGNON SUR LA CONVERSATION : sans lui, la ligne dit
  //  « 12 messages » tout court, et la mesure du « avec qui » ne
  //  mesurait que mon oubli de décor.
  const { q } = await monter({
    lesRp: AVEC_SMS,
    lesCompagnons: [...COMPAGNONS, { sujet_id: 400, pseudo: "Murphy" }],
  });
  await q.click('[data-wm-carnet-onglet="mes-rp"]');
  await q.click('[data-wm-rp-vue="tableau"]');
  await q.waitForTimeout(400);

  const tableau = await q.evaluate(() => ({
    cartes: [...document.querySelectorAll("[data-wm-rp-carte]")]
      .map((c) => Number(c.getAttribute("data-wm-rp-carte"))),
    compte: document.querySelector("[data-wm-rp-compte]")?.textContent?.trim() ?? "",
    smsCompte: document.querySelector("[data-wm-rp-sms-compte]")?.textContent?.trim() ?? "",
  }));
  dire(
    "LA CONVERSATION N'EST PAS UNE CARTE DU TABLEAU",
    !tableau.cartes.includes(400) && tableau.cartes.length === 3,
    JSON.stringify(tableau),
  );
  dire(
    "ET CHAQUE BLOC COMPTE LE SIEN : les RP d'un côté, les SMS de l'autre",
    //  Le compte des RP ne parle plus des conversations : les annoncer
    //  deux fois ferait chercher où est la différence.
    tableau.compte.includes("3 RP") && !tableau.compte.includes("conversation") &&
      tableau.smsCompte === "Une conversation au Messenger.",
    JSON.stringify({ compte: tableau.compte, smsCompte: tableau.smsCompte }),
  );

  //  ── LES SMS NE SONT PAS UNE VUE, ET ILS SONT LÀ DANS LES DEUX ───
  //
  //  « Tableau et liste c'est un style d'affichage des rps. Alors que
  //  les sms ça pourrait faire partie des deux onglets. » Mon premier
  //  jet en avait fait un troisième bouton : choisir SMS faisait
  //  disparaître les RP, alors que ce sont deux choses qu'on regarde
  //  ensemble.
  const pasUneVue = await q.evaluate(() => ({
    boutons: [...document.querySelectorAll("[data-wm-rp-vue]")]
      .map((b) => b.getAttribute("data-wm-rp-vue")),
    blocVisible: document.querySelector("[data-wm-rp-sms-bloc]")?.hidden === false,
    tableauVisible: document.querySelector("[data-wm-rp-tableau]")?.hidden === false,
  }));
  dire(
    "DEUX VUES SEULEMENT, ET LE BLOC DES SMS EST LÀ EN MÊME TEMPS QUE LE TABLEAU",
    pasUneVue.boutons.length === 2 && pasUneVue.boutons.join(",") === "attente,tableau" &&
      pasUneVue.blocVisible && pasUneVue.tableauVisible,
    JSON.stringify(pasUneVue),
  );

  //  ── ET LES CHOIX SONT SOUS LE TITRE ─────────────────────────────
  //
  //  « Tu peux mettre les options tableau et liste en dessous de
  //  "RPs". » Mesuré en pixels : un titre et des boutons sur la même
  //  ligne ont le même haut, l'un en dessous de l'autre non.
  const sousLeTitre = await q.evaluate(() => {
    const titre = document.querySelector(
      '[data-wm-carnet-page="mes-rp"] .wm-carnet__titre',
    );
    const vues = document.querySelector('[data-wm-rp-vue="tableau"]');
    if (titre === null || vues === null) return null;
    const t = titre.getBoundingClientRect();
    const v = vues.getBoundingClientRect();
    return { basDuTitre: Math.round(t.bottom), hautDesVues: Math.round(v.top) };
  });
  dire(
    "LES DEUX VUES SONT SOUS LE TITRE, pas à côté",
    sousLeTitre !== null && sousLeTitre.hautDesVues >= sousLeTitre.basDuTitre - 2,
    JSON.stringify(sousLeTitre),
  );

  await q.click('[data-wm-rp-vue="attente"]');
  await q.waitForTimeout(250);
  const enListe = await q.evaluate(() => ({
    //  ET IL Y RESTE : c'est tout le sens de « ça fait partie des deux
    //  onglets ».
    blocVisible: document.querySelector("[data-wm-rp-sms-bloc]")?.hidden === false,
    listeVisible: document.querySelector("[data-wm-rp-attente]")?.hidden === false,
    //  LA CONVERSATION N'EST DANS AUCUNE PARTIE non plus.
    sujets: [...document.querySelectorAll("[data-wm-rp-attente] [data-wm-rp-sujet]")]
      .map((e) => e.getAttribute("data-wm-rp-sujet")),
  }));
  dire(
    "PAR CE QUI M'ATTEND AUSSI, LE BLOC DES SMS EST LÀ — ET LA CONVERSATION N'EST DANS AUCUNE PARTIE",
    enListe.blocVisible && enListe.listeVisible && !enListe.sujets.includes("400") &&
      enListe.sujets.length === 2,
    JSON.stringify(enListe),
  );

  //  ── ET ELLES S'AFFICHENT AUTREMENT ──────────────────────────────
  //
  //  « Mais faudrait les afficher autrement. » Des vignettes, pas des
  //  lignes et pas des colonnes : le nom de la personne en premier,
  //  parce qu'un fil s'appelle « Tu es où ? » et que ça ne dit pas à
  //  qui on parle.
  const vignette = await q.evaluate(() => {
    const li = document.querySelector("[data-wm-rp-sms-fil]");
    if (li === null) return null;
    return {
      qui: li.querySelector(".wm-rp__sms-qui")?.textContent ?? "",
      titre: li.querySelector(".wm-rp__sms-titre")?.textContent ?? "",
      mene: li.querySelector(".wm-rp__sms-titre")?.getAttribute("href") ?? "",
      pied: li.querySelector(".wm-rp__sms-pied")?.textContent ?? "",
      etat: li.querySelector(".wm-rp__etat")?.textContent ?? "",
      //  PAS DE MENU D'ÉTAT : on ne met pas un SMS « en pause ».
      menus: li.querySelectorAll("select").length,
      //  ET CE N'EST PAS UNE LIGNE DE LISTE : la forme diffère, et
      //  c'est ce qu'elle a demandé.
      commeUneLigne: li.classList.contains("wm-rp__ligne"),
    };
  });
  dire(
    "LA VIGNETTE MET LA PERSONNE EN PREMIER, et son titre mène au dernier message",
    vignette !== null && vignette.qui === "Murphy" && vignette.titre === "Tu es où ?" &&
      vignette.mene === "/t400-#15700",
    JSON.stringify(vignette),
  );
  dire(
    "ELLE DIT COMBIEN DE MESSAGES ET À QUI D'ÉCRIRE, SANS MENU D'ÉTAT NI FORME DE LISTE",
    //  LE MOT EST CELUI DE `MOTS` — « à moi d'écrire » : c'est le
    //  carnet qui parle à la première personne, et les vignettes ne
    //  doivent pas en inventer un second.
    (vignette?.pied ?? "").includes("12 messages") &&
      vignette?.etat === "à moi d'écrire" && vignette?.menus === 0 &&
      vignette?.commeUneLigne === false,
    JSON.stringify(vignette),
  );
  await q.close();
}

{
  //  ── SANS CONVERSATION, PAS DE BLOC ──────────────────────────────
  //
  //  Un encadré qui dit « rien » prend la place d'un encadré qui dirait
  //  quelque chose, et sur une page qui a déjà un tableau il se lit
  //  comme une panne. C'est le tuto qui dit où elles arriveront.
  const { q } = await monter({ lesRp: RP, lesCompagnons: COMPAGNONS });
  await q.click('[data-wm-carnet-onglet="mes-rp"]');
  await q.click('[data-wm-rp-vue="tableau"]');
  await q.waitForTimeout(400);
  const sansSms = await q.evaluate(() => ({
    bloc: document.querySelector("[data-wm-rp-sms-bloc]")?.hidden,
    vignettes: document.querySelectorAll("[data-wm-rp-sms-fil]").length,
    //  ET LE TABLEAU, LUI, EST BIEN LÀ : pas de bloc SMS ne veut pas
    //  dire pas de page.
    cartes: document.querySelectorAll("[data-wm-rp-carte]").length,
  }));
  dire(
    "SANS CONVERSATION, LE BLOC DES SMS NE S'AFFICHE PAS DU TOUT",
    sansSms.bloc === true && sansSms.vignettes === 0 && sansSms.cartes === 3,
    JSON.stringify(sansSms),
  );
  await q.close();
}

{
  //  ── LE RÉCAP DE BUTIN, EN ZONE SAUVAGE ──────────────────────────
  //
  //  « Ce serait cool aussi d'avoir un récap pour les rps des zones
  //  sauvages de ce qu'on va récupérer si on clôture le sujet (rp solo
  //  et à plusieurs). »
  //
  //  LE REGISTRE DU DÉCOR PORTE DEUX JOUEURS, et l'ordre compte : la
  //  Poké Ball est TROUVÉE au message 15580 puis UTILISÉE au 15581.
  //  Un cumul qui ne rejouerait pas l'ordre la compterait deux fois en
  //  gain, ou refuserait la capture faute de ball.
  const MOI = "eeee0000-0000-0000-0000-000000000001";
  const AUTRE = "eeee0000-0000-0000-0000-000000000099";
  const REGISTRE = [
    { joueur_id: MOI, message_id: 15579, type: "croise", charge: { especeId: 25 } },
    {
      joueur_id: MOI,
      message_id: 15580,
      type: "objet_trouve",
      charge: { objetId: 4, quantite: 2 },
    },
    {
      joueur_id: MOI,
      message_id: 15581,
      type: "objet_utilise",
      charge: { objetId: 4, quantite: 1 },
    },
    {
      joueur_id: MOI,
      message_id: 15582,
      type: "capture",
      charge: { especeId: 25, niveau: 7 },
    },
    { joueur_id: MOI, message_id: 15583, type: "xp", charge: { pokemonId: "p2", gain: 48 } },
    { joueur_id: MOI, message_id: 15584, type: "pokedollars", charge: { montant: 350 } },
    //  LE BUTIN DE QUELQU'UN D'AUTRE, dans le même sujet. Il ne doit
    //  PAS entrer dans le récap : « rp solo et à plusieurs » veut dire
    //  ce que TU toucherais, pas ce que la table ramasse.
    {
      joueur_id: AUTRE,
      message_id: 15585,
      type: "pokedollars",
      charge: { montant: 9999 },
    },
    {
      joueur_id: AUTRE,
      message_id: 15586,
      type: "capture",
      charge: { especeId: 95, niveau: 30 },
    },
  ];
  const { q, appels } = await monter({
    lesRp: RP,
    lesCompagnons: COMPAGNONS,
    leRegistre: REGISTRE,
    lesObjets: [{ id: 4, nom: "Poké Ball" }],
  });
  await q.click('[data-wm-carnet-onglet="mes-rp"]');
  await q.click('[data-wm-rp-vue="tableau"]');
  await q.waitForTimeout(400);
  await q.click('[data-wm-rp-ouvrir="996"]');
  await q.waitForTimeout(600);

  const vu = await q.evaluate(() => {
    const bloc = document.querySelector("[data-wm-rp-grand-butin]");
    return {
      visible: bloc?.hidden === false,
      titre: bloc?.querySelector(".wm-histoire__etiquette")?.textContent?.trim() ?? "",
      lignes: [...(bloc?.querySelectorAll("[data-wm-rp-grand-butin-liste] li") ?? [])]
        .map((li) => [
          li.querySelector(".wm-rp__butin-etiquette")?.textContent ?? "",
          li.querySelector(".wm-rp__butin-valeur")?.textContent ?? "",
        ]),
    };
  });
  const dit = Object.fromEntries(vu.lignes);
  dire(
    "LE RÉCAP S'AFFICHE, ET IL DIT « SI » — rien n'est acquis avant la clôture",
    vu.visible && vu.titre === "Si tu clôtures ce sujet",
    JSON.stringify({ visible: vu.visible, titre: vu.titre }),
  );
  dire(
    "IL NOMME L'ESPÈCE ET L'OBJET, au lieu d'écrire leurs numéros",
    //  25, c'est Pikachu dans le VRAI `especes.json` — le décor sert le
    //  fichier du dépôt, donc ce nom-là n'est pas inventé ici.
    (dit["CAPTURÉ"] ?? "").includes("Pikachu niv. 7") &&
      (dit["AJOUTÉ AU SAC"] ?? "").includes("Poké Ball") &&
      (dit["CONSOMMÉ"] ?? "").includes("1 Poké Ball"),
    JSON.stringify(dit),
  );
  dire(
    "ET LE POKÉMON PORTE SON SURNOM, pas son UUID",
    //  `p2` est Pika dans CARNET. Le module posé dans le sujet écrit
    //  « ton Pokémon » faute de pouvoir lire `joueur` ; ici, on est
    //  chez soi.
    (dit["EXPÉRIENCE"] ?? "").includes("Pika"),
    JSON.stringify({ experience: dit["EXPÉRIENCE"] }),
  );
  dire(
    "LE BUTIN DE L'AUTRE JOUEUR N'Y EST PAS",
    //  +350 est le mien, 9999 celui de l'autre. Et une seule capture :
    //  la sienne, pas celle du voisin.
    (dit["POKÉDOLLARS"] ?? "") === "+350" &&
      !(dit["CAPTURÉ"] ?? "").includes("niv. 30"),
    JSON.stringify({ pokedollars: dit["POKÉDOLLARS"], capture: dit["CAPTURÉ"] }),
  );

  //  ── ET AILLEURS QU'EN ZONE, ON NE DEMANDE RIEN ──────────────────
  //
  //  977 est à Phenacit — une ville. Le registre n'y a rien à verser,
  //  donc la requête serait posée pour rien.
  const avant = appels.filter((a) => a.ou === "lire-registre").length;
  await q.keyboard.press("Escape");
  await q.waitForTimeout(200);
  await q.click('[data-wm-rp-ouvrir="977"]');
  await q.waitForTimeout(500);
  const apres = appels.filter((a) => a.ou === "lire-registre").length;
  const cache = await q.evaluate(() =>
    document.querySelector("[data-wm-rp-grand-butin]")?.hidden === true
  );
  dire(
    "UN RP EN VILLE NE DEMANDE PAS LE REGISTRE, ET N'AFFICHE PAS DE RÉCAP",
    avant === 1 && apres === 1 && cache === true,
    JSON.stringify({ avant, apres, cache }),
  );
  await q.close();
}

/*  ── IL Y AVAIT UN `Deno.exit(1)` ICI, ET IL COUPAIT LE HARNAIS ────

    Relevé le 14 décembre en ajoutant la section des boîtes : elle ne
    tournait jamais. Ce `exit` datait d'une époque où le fichier
    s'arrêtait là ; mille sept cents lignes de contrôles ont été
    ajoutées DERRIÈRE lui depuis.

    CE QU'IL FAISAIT : au premier défaut d'une des sections du haut, le
    processus mourait sur place — sans bilan, sans « N DÉFAUT(S) », et
    surtout sans avoir lancé la moitié basse. On croyait lire un
    harnais qui s'arrête ; on lisait un harnais qui n'a pas fini.

    ET CE QU'IL CACHAIT, qui est pire : il n'y avait AUCUN `exit` à la
    fin du fichier. Un défaut survenant APRÈS cette ligne laissait donc
    le processus rendre 0 — un harnais rouge que le CI voyait vert.
    C'est maintenant la dernière ligne du fichier qui décide. */

{
  //  ── CE QUE LA CARTE SAIT DIRE, APRÈS LE 23 NOVEMBRE ─────────────
  //
  //  Quatre demandes du même message, mesurées ensemble parce qu'elles
  //  vivent sur les mêmes cartes : le titre, les gens, l'ajout à la
  //  main, et le lieu.
  const { q, appels } = await monter({
    lesRp: RP,
    lesCompagnons: COMPAGNONS,
    lesInvites: INVITES,
  });
  await q.click('[data-wm-carnet-onglet="mes-rp"]');
  await q.click('[data-wm-rp-vue="tableau"]');
  await q.waitForTimeout(400);

  dire(
    "LES INVITÉS SONT LUS AU MÊME PASSAGE que les RP, les compagnons et les colonnes",
    appels.filter((a) => a.ou === "lire-invites").length === 1,
    JSON.stringify(appels.filter((a) => String(a.ou).startsWith("lire-")).map((a) => a.ou)),
  );

  const cartes = await q.evaluate(() => {
    const lire = (sujetId) => {
      const c = [...document.querySelectorAll("[data-wm-rp-carte]")]
        .find((x) => x.getAttribute("data-wm-rp-carte") === String(sujetId));
      return c === undefined ? null : {
        avec: c.querySelector(".wm-rp__pile")?.getAttribute("aria-label") ?? "",
        ou: (c.querySelector(".wm-rp__photo-nom") ?? c.querySelector(".wm-rp__carte-ou"))
          ?.textContent?.trim() ?? "",
        croix: c.querySelector("[data-wm-rp-retirer]") !== null,
      };
    };
    return { prevu: lire(1200), encours: lire(996), autre: lire(977) };
  });

  dire(
    "UNE CARTE PRÉVUE AFFICHE ENFIN AVEC QUI — personne n'a posté, mais le joueur le sait",
    cartes.prevu !== null && cartes.prevu.avec.includes("Erin Kavanagh"),
    JSON.stringify(cartes.prevu),
  );
  dire(
    "L'INVITÉ S'AJOUTE AUX PARTICIPANTS RELEVÉS, il ne les remplace pas",
    cartes.autre !== null && cartes.autre.avec.includes("Linus Armstrong") &&
      cartes.autre.avec.includes("Wren Sallow"),
    JSON.stringify(cartes.autre?.avec),
  );
  dire(
    "ET CELUI QUI A FINI PAR POSTER NE PARAÎT QU'UNE FOIS, quelle que soit la casse",
    cartes.encours !== null &&
      (cartes.encours.avec.match(/murphy/gi) ?? []).length === 1,
    JSON.stringify(cartes.encours?.avec),
  );
  dire(
    "LE LIEU EST SUR LA CARTE, et la croix aussi — sur TOUTES les colonnes",
    cartes.encours?.ou === "Montagnes Embrumées" &&
      cartes.prevu?.croix === true && cartes.encours?.croix === true,
    JSON.stringify({
      ou: cartes.encours?.ou,
      prevu: cartes.prevu?.croix,
      encours: cartes.encours?.croix,
    }),
  );
  await q.close();
}

{
  //  ── ON DEMANDE AVANT D'EFFACER ──────────────────────────────────
  //
  //  « Avoir une boîte de dialogue qui demande si on veut vraiment
  //  supprimer ce rp. » Et la question doit NOMMER le RP : « supprimer
  //  cette carte ? » ne dit pas laquelle quand on a cliqué sur la
  //  mauvaise croix.
  const { q, appels } = await monter({ lesRp: RP, lesCompagnons: COMPAGNONS });
  await q.click('[data-wm-carnet-onglet="mes-rp"]');
  await q.click('[data-wm-rp-vue="tableau"]');
  await q.waitForTimeout(400);

  const demande = await q.evaluate(() => {
    document.querySelector('[data-wm-rp-retirer="996"]').click();
    const d = document.querySelector("[data-wm-rp-confirme]");
    return {
      ouvert: d.open,
      quoi: d.querySelector("[data-wm-rp-confirme-quoi]").textContent.trim(),
      cartes: document.querySelectorAll("[data-wm-rp-carte]").length,
    };
  });
  dire(
    "LA CROIX DEMANDE, ET LA QUESTION NOMME LE RP",
    demande.ouvert === true && demande.quoi.includes("La brume ne lève pas"),
    JSON.stringify(demande),
  );

  const annule = await q.evaluate(() => {
    document.querySelector("[data-wm-rp-confirme-non]").click();
    return {
      ouvert: document.querySelector("[data-wm-rp-confirme]").open,
      cartes: document.querySelectorAll("[data-wm-rp-carte]").length,
    };
  });
  dire(
    "ANNULER N'EFFACE RIEN — et c'est le seul moyen de le prouver",
    annule.ouvert === false && annule.cartes === demande.cartes,
    JSON.stringify(annule),
  );
  dire(
    "   et aucun DELETE n'est parti",
    appels.filter((a) => a.ou === "DELETE-rp").length === 0,
    JSON.stringify(appels.filter((a) => String(a.ou).includes("rp")).map((a) => a.ou)),
  );

  //  ── ET LA DEUXIÈME FOIS, ON CONFIRME ──────────────────────────
  const fait = await q.evaluate(async () => {
    document.querySelector('[data-wm-rp-retirer="996"]').click();
    document.querySelector("[data-wm-rp-confirme-oui]").click();
    await new Promise((r) => setTimeout(r, 300));
    return {
      reste: document.querySelector('[data-wm-rp-carte="996"]') === null,
      cartes: document.querySelectorAll("[data-wm-rp-carte]").length,
    };
  });
  dire(
    "CONFIRMER EFFACE, et seulement la carte visée",
    fait.reste === true && fait.cartes === demande.cartes - 1,
    JSON.stringify(fait),
  );
  dire(
    "   et le DELETE part sur le bon sujet",
    appels.some((a) => a.ou === "DELETE-rp" && String(a.ou_quoi).includes("996")),
    JSON.stringify(appels.filter((a) => a.ou === "DELETE-rp").map((a) => a.ou_quoi)),
  );
  await q.close();
}

{
  //  ── LA COLONNE ABANDONNÉE, ET LE CHOIX DES COLONNES ─────────────
  //
  //  « Il faudrait aussi une colonne abandonné » · « la personne peut
  //  afficher les colonnes qu'elle souhaite. »
  const { q, appels } = await monter({
    lesRp: RP,
    lesCompagnons: COMPAGNONS,
    //  UNE COLONNE CACHÉE DANS LE DÉCOR : c'est l'état qu'on ne peut
    //  pas obtenir en cliquant, et celui qui compte au chargement.
    lesNomsDeColonnes: [
      { etat: "solo", nom: "Mes solos", montree: false },
      { etat: "prevu", nom: "À lancer", montree: true },
    ],
  });
  await q.click('[data-wm-carnet-onglet="mes-rp"]');
  await q.click('[data-wm-rp-vue="tableau"]');
  await q.waitForTimeout(400);

  const colonnes = await q.evaluate(() => ({
    clefs: [...document.querySelectorAll("[data-wm-rp-colonne]")]
      .map((c) => c.getAttribute("data-wm-rp-colonne")),
    cases: [...document.querySelectorAll("[data-wm-rp-colonne-montree]")]
      .map((c) => [c.getAttribute("data-wm-rp-colonne-montree"), c.checked]),
    mots: [...document.querySelectorAll(".wm-rp__colonnes-choix span")]
      .map((s) => s.textContent.trim()),
  }));

  dire(
    "LA COLONNE « ABANDONNÉ » EXISTE, et elle est avant les clôturés",
    colonnes.clefs.includes("abandonne") &&
      colonnes.clefs.indexOf("abandonne") < colonnes.clefs.indexOf("cloture"),
    JSON.stringify(colonnes.clefs),
  );
  dire(
    "UNE COLONNE CACHÉE NE S'AFFICHE PAS, et sa case est décochée",
    !colonnes.clefs.includes("solo") &&
      colonnes.cases.some(([c, v]) => c === "solo" && v === false),
    JSON.stringify({ clefs: colonnes.clefs, cases: colonnes.cases }),
  );
  dire(
    "LE PANNEAU DIT LE NOM QU'ELLE PORTE, pas le mot du code",
    colonnes.mots.includes("À lancer") && colonnes.mots.includes("Mes solos"),
    JSON.stringify(colonnes.mots),
  );

  //  ── COCHER LA RAMÈNE, ET ÉCRIT ─────────────────────────────────
  const apres = await q.evaluate(async () => {
    document.querySelector('[data-wm-rp-colonne-montree="solo"]').click();
    await new Promise((r) => setTimeout(r, 300));
    return [...document.querySelectorAll("[data-wm-rp-colonne]")]
      .map((c) => c.getAttribute("data-wm-rp-colonne"));
  });
  dire(
    "COCHER LA RAMÈNE TOUT DE SUITE, sans attendre le réseau",
    apres.includes("solo"),
    JSON.stringify(apres),
  );
  const ecrit = appels.filter((a) => a.ou === "POST-nom").at(-1);
  dire(
    "ET L'ÉCRITURE REPOSE LE NOM EN PLACE — la base l'exige, et sans lui le choix serait refusé",
    ecrit !== undefined && ecrit.corps.etat === "solo" && ecrit.corps.montree === true &&
      ecrit.corps.nom === "Mes solos" &&
      String(ecrit.prefere).includes("merge-duplicates"),
    JSON.stringify(ecrit),
  );
  await q.close();
}

{
  //  ── LE BOUTON D'INFOS N'ÉCRIT PLUS « EN GRAND » ─────────────────
  //
  //  « Pourquoi en liste tu écris "en grand" pour afficher les infos du
  //  rp ? Mets juste un bouton avec une icône. » Le mot décrivait ce
  //  que le bouton fait à la FENÊTRE, pas ce qu'on va y trouver.
  const { q } = await monter({ lesRp: RP, lesCompagnons: COMPAGNONS });
  await q.click('[data-wm-carnet-onglet="mes-rp"]');
  await q.click('[data-wm-rp-vue="tableau"]');
  await q.waitForTimeout(400);
  await q.click('[data-wm-rp-vue="attente"]');
  await q.waitForTimeout(300);

  const bouton = await q.evaluate(() => {
    //  LA LIGNE DU RP QU'ON NOMME, et pas la première venue : la liste
    //  est triée par date, donc « la première » change dès qu'un décor
    //  bouge — et la mesure dirait faux pour une bonne raison. Elle
    //  l'avait déjà dit une fois, en attrapant « Un café, deux
    //  silences ».
    const b = document.querySelector('[data-wm-rp-attente] [data-wm-rp-ouvrir="996"]');
    const r = b.getBoundingClientRect();
    return {
      mots: b.textContent.trim(),
      icone: b.querySelector("svg") !== null,
      //  L'ÉTIQUETTE HORS ÉCRAN NOMME LE RP : une icône qui porte le
      //  sens n'est lisible que par qui l'a déjà appris.
      dit: b.querySelector(".wm-carnet__hors-ecran")?.textContent?.trim() ?? "",
      cache: b.querySelector("svg")?.getAttribute("aria-hidden"),
      taille: [Math.round(r.width), Math.round(r.height)],
    };
  });
  dire(
    "UNE ICÔNE, PLUS LE MOT « EN GRAND »",
    bouton.icone === true && !/en grand/i.test(bouton.mots),
    JSON.stringify(bouton),
  );
  dire(
    "ET LE MOT RESTE POUR QUI ÉCOUTE LA PAGE, avec le nom du RP",
    bouton.cache === "true" && /infos/i.test(bouton.dit) &&
      bouton.dit.includes("brume"),
    JSON.stringify(bouton.dit),
  );
  dire(
    "UNE CIBLE QU'UN DOIGT PEUT VISER",
    bouton.taille[0] >= 26 && bouton.taille[1] >= 26,
    `${bouton.taille[0]} × ${bouton.taille[1]} px`,
  );
  await q.close();
}

{
  //  ── AJOUTER ET RETIRER QUELQU'UN À LA MAIN ──────────────────────
  const { q, appels } = await monter({
    lesRp: RP,
    lesCompagnons: COMPAGNONS,
    lesInvites: INVITES,
  });
  await q.click('[data-wm-carnet-onglet="mes-rp"]');
  await q.click('[data-wm-rp-vue="tableau"]');
  await q.waitForTimeout(400);
  await q.evaluate(() => document.querySelector('[data-wm-rp-ouvrir="1200"]').click());
  await q.waitForTimeout(200);

  const dedans = await q.evaluate(() => ({
    //  `> span:first-child` : un `span` tout court attrapait AUSSI
    //  l'étiquette hors écran rangée dans la croix — « Retirer Erin
    //  Kavanagh » comptait pour un second invité.
    noms: [...document.querySelectorAll(
      "[data-wm-rp-grand-invites] .wm-rp__invite > span:first-child",
    )].map((s) => s.textContent.trim()),
    croix: document.querySelectorAll("[data-wm-rp-desinviter]").length,
  }));
  dire(
    "LE GRAND DIALOGUE LISTE LES INVITÉS, chacun avec sa croix",
    JSON.stringify(dedans.noms) === JSON.stringify(["Erin Kavanagh"]) && dedans.croix === 1,
    JSON.stringify(dedans),
  );

  const ajoute = await q.evaluate(async () => {
    const champ = document.querySelector("[data-wm-rp-grand-invite]");
    champ.value = "Wren Sallow";
    document.querySelector("[data-wm-rp-grand-inviter]").click();
    await new Promise((r) => setTimeout(r, 300));
    return {
      noms: [
        ...document.querySelectorAll(
          "[data-wm-rp-grand-invites] .wm-rp__invite > span:first-child",
        ),
      ]
        .map((s) => s.textContent.trim()),
      champ: champ.value,
      dit: document.querySelector("[data-wm-rp-grand-dit]").textContent.trim(),
      carte: document.querySelector('[data-wm-rp-carte="1200"] .wm-rp__pile')
        ?.getAttribute("aria-label") ?? "",
    };
  });
  dire(
    "ON AJOUTE QUELQU'UN, LE CHAMP SE VIDE, ET LA CARTE DERRIÈRE SUIT",
    ajoute.noms.includes("Wren Sallow") && ajoute.champ === "" &&
      ajoute.carte.includes("Wren Sallow"),
    JSON.stringify(ajoute),
  );
  const envoi = appels.filter((a) => a.ou === "POST-invite").at(-1);
  dire(
    "   et l'écriture porte le sujet et le pseudo",
    envoi !== undefined && envoi.corps.sujet_id === 1200 &&
      envoi.corps.pseudo === "Wren Sallow",
    JSON.stringify(envoi),
  );

  //  ── LE MÊME DEUX FOIS NE S'ÉCRIT PAS ──────────────────────────
  const deux = await q.evaluate(async () => {
    const champ = document.querySelector("[data-wm-rp-grand-invite]");
    champ.value = "wren sallow";
    document.querySelector("[data-wm-rp-grand-inviter]").click();
    await new Promise((r) => setTimeout(r, 200));
    return {
      combien: document.querySelectorAll("[data-wm-rp-desinviter]").length,
      dit: document.querySelector("[data-wm-rp-grand-dit]").textContent.trim(),
    };
  });
  dire(
    "LE MÊME PSEUDO NE S'AJOUTE PAS DEUX FOIS, même écrit autrement",
    deux.combien === 2 && /déjà/i.test(deux.dit),
    JSON.stringify(deux),
  );
  dire(
    "   et aucune seconde écriture n'est partie",
    appels.filter((a) => a.ou === "POST-invite").length === 1,
    String(appels.filter((a) => a.ou === "POST-invite").length),
  );

  //  ── ET LA CROIX RETIRE ────────────────────────────────────────
  const oter = await q.evaluate(async () => {
    document.querySelector('[data-wm-rp-desinviter="Erin Kavanagh"]').click();
    await new Promise((r) => setTimeout(r, 300));
    //  `> span:first-child` : un `span` tout court attrapait AUSSI
    //  l'étiquette hors écran rangée dans la croix — « Retirer Erin
    //  Kavanagh » comptait pour un second invité.
    return [...document.querySelectorAll(
      "[data-wm-rp-grand-invites] .wm-rp__invite > span:first-child",
    )].map((s) => s.textContent.trim());
  });
  dire(
    "LA CROIX RETIRE CELUI QU'ON VISE",
    JSON.stringify(oter) === JSON.stringify(["Wren Sallow"]),
    JSON.stringify(oter),
  );
  const parti = appels.filter((a) => a.ou === "DELETE-invite").at(-1);
  dire(
    "   et le pseudo est échappé dans l'adresse — « Jean-Luc, dit Jango » est un pseudo possible",
    parti !== undefined && String(parti.ou_quoi).includes("Erin%20Kavanagh"),
    JSON.stringify(parti?.ou_quoi),
  );
  await q.close();
}

// ── 7 quinquies · Les modèles de RP, 23 novembre ────────────────────
//
//  « Je n'arrive pas à sauvegarder les modèles. »
//
//  Deux défauts se tenaient la main : les index uniques de la 0067
//  étaient PARTIELS, et un index partiel ne sert pas à un `ON CONFLICT` ;
//  et le navigateur ne nommait pas `on_conflict`, donc PostgREST
//  résolvait sur la clé primaire. Le bouton ne pouvait pas marcher.
//
//  Ce bloc mesure le geste entier, décor exigeant : s'il manque
//  `on_conflict=joueur_id,nom`, la route rend 409 comme la vraie base.

const DEUX_MODELES = [
  {
    id: "forum-1",
    joueur_id: null,
    nom: "Fiche de présentation",
    corps: "[b]Nom :[/b]\n[b]Âge :[/b]",
  },
  { id: "mien-1", joueur_id: "j-1", nom: "Mon intro", corps: "Le vent se lève." },
];

{
  const { q, appels } = await monter({ brouillons: TROIS, lesModeles: DEUX_MODELES });
  await q.click('[data-wm-carnet-onglet="ecrire"]');
  await q.waitForTimeout(200);

  //  ── RIEN N'EST LU TANT QUE LE VOLET N'EST PAS OUVERT ────────────
  dire(
    "LE VOLET FERMÉ NE LIT RIEN",
    appels.filter((a) => a.ou === "modeles").length === 0,
    JSON.stringify(appels.filter((a) => a.ou === "modeles")),
  );

  //  ── LES TROIS VOLETS, ET UN SEUL À LA FOIS ──────────────────────
  const volets = await q.evaluate(() => ({
    onglets: [...document.querySelectorAll("[data-wm-ecrire-onglet]")].map((o) =>
      o.textContent.trim()
    ),
    vus: [...document.querySelectorAll("[data-wm-ecrire-volet]")]
      .filter((v) => !v.hidden).map((v) => v.dataset.wmEcrireVolet),
    pris: document.querySelector('[aria-selected="true"][data-wm-ecrire-onglet]')
      ?.dataset.wmEcrireOnglet,
  }));
  dire(
    "CINQ VOLETS, ET LE TEXTE EST CELUI QUI S'OUVRE",
    volets.onglets.join("|") ===
        "Le texte|Mise en page|Modèles|Brouillons|Objectifs et stats" &&
      volets.vus.join("|") === "texte" && volets.pris === "texte",
    JSON.stringify(volets),
  );

  //  LES FLÈCHES DÉPLACENT LE FOCUS : c'est ce qu'un `tablist`
  //  promet, et sans ça le motif ARIA est une décoration.
  const auClavier = await q.evaluate(async () => {
    const premier = document.querySelector('[data-wm-ecrire-onglet="texte"]');
    premier.focus();
    premier.dispatchEvent(
      new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }),
    );
    await new Promise((r) => setTimeout(r, 80));
    return {
      focus: document.activeElement?.dataset?.wmEcrireOnglet,
      vus: [...document.querySelectorAll("[data-wm-ecrire-volet]")]
        .filter((v) => !v.hidden).map((v) => v.dataset.wmEcrireVolet),
    };
  });
  dire(
    "   et la flèche droite passe au volet suivant",
    auClavier.focus === "mise-en-page" && auClavier.vus.join("|") === "mise-en-page",
    JSON.stringify(auClavier),
  );

  //  ── LE BOUTON DU PIED EMMÈNE AUX MODÈLES, ET LIT ────────────────
  await q.evaluate(() => {
    document.querySelector('[data-wm-ecrire-onglet="texte"]').click();
  });
  await q.click("[data-wm-ecrire-vers-modeles]");
  await q.waitForTimeout(300);

  const liste = await q.evaluate(() => ({
    noms: [...document.querySelectorAll(".wm-ecrire__modele-nom")].map((e) => e.textContent),
    marques: [...document.querySelectorAll(".wm-ecrire__modele")].map((li) =>
      li.querySelector(".wm-ecrire__modele-marque")?.textContent ?? ""
    ),
    //  LE TEXTE EST LÀ, et c'est tout l'objet du volet : on lit avant
    //  de poser vingt lignes dans son brouillon.
    corps: [...document.querySelectorAll(".wm-ecrire__modele-corps")].map((e) => e.textContent),
    gestes: [...document.querySelectorAll(".wm-ecrire__modele")].map((li) =>
      [...li.querySelectorAll("button")].map((b) => b.textContent).join(",")
    ),
    vu: !document.querySelector('[data-wm-ecrire-volet="modeles"]').hidden,
  }));
  dire(
    "LE VOLET OUVERT LIT, MONTRE LE TEXTE, ET MARQUE CEUX DU FORUM",
    liste.vu === true && liste.noms.join("|") === "Fiche de présentation|Mon intro" &&
      liste.marques.join("|") === "du forum|" &&
      liste.corps[1] === "Le vent se lève.",
    JSON.stringify({ noms: liste.noms, marques: liste.marques, vu: liste.vu }),
  );
  //  « SUPPRIMER » N'EXISTE QUE SUR LES SIENS. Le montrer grisé sur un
  //  modèle du forum apprendrait à se méfier de l'écran.
  dire(
    "   et « Supprimer » n'existe que sur les siens",
    liste.gestes[0] === "Poser dans mon brouillon,Copier" &&
      liste.gestes[1] === "Poser dans mon brouillon,Copier,Supprimer",
    JSON.stringify(liste.gestes),
  );

  //  ── POSER SE FAIT AU CURSEUR, SANS RIEN EFFACER ─────────────────
  const insere = await q.evaluate(async () => {
    const champ = document.querySelector("[data-wm-ecrire-corps]");
    champ.value = "AVANT|APRÈS";
    //  LE CURSEUR EST CELUI DE LA PAGE depuis l'atelier (27 décembre) :
    //  la page le retient quand on part vers les modèles.
    const page = document.querySelector("[data-wm-ecrire-page]");
    page.focus();
    const r = document.createRange();
    r.setStart(page.firstChild, 6);
    r.collapse(true);
    getSelection().removeAllRanges();
    getSelection().addRange(r);
    await new Promise((f) => setTimeout(f, 50));
    //  le premier modèle de la liste : celui du forum
    document.querySelectorAll(".wm-ecrire__modele")[0]
      .querySelectorAll("button")[0].click();
    await new Promise((r) => setTimeout(r, 200));
    return {
      corps: champ.value,
      curseur: champ.selectionStart,
      mots: document.querySelector("[data-wm-ecrire-mots]").textContent,
      //  ON REVIENT AU TEXTE : poser un modèle, c'est vouloir écrire
      //  dessus. Rester sur la liste obligerait à revenir à la main.
      vus: [...document.querySelectorAll("[data-wm-ecrire-volet]")]
        .filter((v) => !v.hidden).map((v) => v.dataset.wmEcrireVolet),
    };
  });
  dire(
    "POSER MET LE MODÈLE AU CURSEUR, SANS RIEN EFFACER, ET REVIENT AU TEXTE",
    insere.corps === "AVANT|[b]Nom :[/b]\n[b]Âge :[/b]APRÈS" &&
      insere.vus.join("|") === "texte",
    JSON.stringify(insere),
  );
  //  LE COMPTEUR A BOUGÉ : c'est la preuve que l'`input` posé à la main
  //  est bien parti — une écriture par script n'en émet pas.
  dire(
    "   et le compteur de mots a bougé, donc l'`input` à la main est parti",
    insere.mots !== "4" && insere.mots !== "0",
    insere.mots,
  );

  //  ── CE QUI NE MARCHAIT PAS : GARDER ─────────────────────────────
  const garde = await q.evaluate(async () => {
    document.querySelector('[data-wm-ecrire-onglet="modeles"]').click();
    document.querySelector("[data-wm-ecrire-modele-nom]").value = "Mon ouverture";
    document.querySelector("[data-wm-ecrire-garder-modele]").click();
    await new Promise((r) => setTimeout(r, 300));
    return {
      dit: document.querySelector("[data-wm-ecrire-modele-dit]").textContent,
      noms: [...document.querySelectorAll(".wm-ecrire__modele-nom")].map((e) => e.textContent),
      nomVide: document.querySelector("[data-wm-ecrire-modele-nom]").value === "",
    };
  });
  const envoi = appels.filter((a) => a.ou === "modele-garde").at(-1);
  dire(
    "L'ADRESSE NOMME LA RÉSOLUTION — c'est tout le défaut du 23 novembre",
    envoi !== undefined && envoi.sur === "joueur_id,nom",
    JSON.stringify(envoi?.sur),
  );
  dire(
    "   et le modèle est gardé, le champ vidé, la liste à jour",
    garde.dit === "« Mon ouverture » gardé." && garde.nomVide === true &&
      garde.noms.length === 3 && garde.noms.includes("Mon ouverture"),
    JSON.stringify(garde),
  );

  //  ── GARDER DEUX FOIS SOUS LE MÊME NOM REMPLACE ──────────────────
  //
  //  C'est le geste réel : on retouche son modèle et on le regarde.
  //  Sans l'`upsert`, on obtiendrait deux « Mon ouverture »
  //  indistinguables — ou un refus.
  const deuxFois = await q.evaluate(async () => {
    document.querySelector("[data-wm-ecrire-corps]").value = "Le vent est tombé.";
    document.querySelector("[data-wm-ecrire-modele-nom]").value = "Mon ouverture";
    document.querySelector("[data-wm-ecrire-garder-modele]").click();
    await new Promise((r) => setTimeout(r, 300));
    return [...document.querySelectorAll(".wm-ecrire__modele-nom")].map((e) => e.textContent);
  });
  dire(
    "GARDER DEUX FOIS SOUS LE MÊME NOM REMPLACE, ET NE DOUBLE PAS LA LIGNE",
    deuxFois.filter((o) => o === "Mon ouverture").length === 1 && deuxFois.length === 3,
    JSON.stringify(deuxFois),
  );

  //  ── UN NOM VIDE SE REFUSE AVANT LA REQUÊTE ──────────────────────
  const avant = appels.filter((a) => a.ou === "modele-garde").length;
  const vide = await q.evaluate(async () => {
    document.querySelector("[data-wm-ecrire-modele-nom]").value = "   ";
    document.querySelector("[data-wm-ecrire-garder-modele]").click();
    await new Promise((r) => setTimeout(r, 200));
    return document.querySelector("[data-wm-ecrire-modele-dit]").textContent;
  });
  dire(
    "UN NOM VIDE SE REFUSE ICI, SANS DÉRANGER LA BASE",
    vide === "Il me faut un nom pour ce modèle." &&
      appels.filter((a) => a.ou === "modele-garde").length === avant,
    JSON.stringify({
      vide,
      avant,
      apres: appels.filter((a) => a.ou === "modele-garde").length,
    }),
  );

  const ote = await q.evaluate(async () => {
    //  « Mon intro » est le deuxième : on prend SON bouton Supprimer.
    const sien = [...document.querySelectorAll(".wm-ecrire__modele")].find((li) =>
      li.querySelector(".wm-ecrire__modele-nom").textContent === "Mon intro"
    );
    [...sien.querySelectorAll("button")].find((b) => b.textContent === "Supprimer")
      .click();
    await new Promise((r) => setTimeout(r, 300));
    return [...document.querySelectorAll(".wm-ecrire__modele-nom")].map((e) => e.textContent);
  });
  dire(
    "LA SUPPRESSION ÔTE CELUI QU'ON VISE",
    !ote.includes("Mon intro") && ote.includes("Fiche de présentation"),
    JSON.stringify(ote),
  );
  await q.close();
}

// ── 7 sexies · Ajouter sans taper de titre, 23 novembre ─────────────
//
//  « Je peux plus ajouter de cartes. »
//
//  Le harnais mesurait l'ajout AVEC un titre tapé, et ce chemin-là
//  marchait. Le chemin neuf — champ vide, titre cherché sur le forum —
//  n'était pas mesuré du tout, et c'est celui qu'on emprunte depuis
//  qu'on n'a plus à taper le titre.

{
  //  ── LE TITRE SE TROUVE, ET L'ENTITÉ SE DÉCODE ───────────────────
  const { q, appels, demandes } = await monter({ lesRp: RP });
  await q.click('[data-wm-carnet-onglet="mes-rp"]');
  await q.click('[data-wm-rp-vue="tableau"]');
  await q.waitForTimeout(300);
  await q.click("[data-wm-rp-ajout-ouvrir]");
  await q.fill(
    "[data-wm-rp-neuf-adresse]",
    "https://mysteryinrhode.forumactif.com/t1450-le-pont",
  );
  await q.click("[data-wm-rp-ajouter]");
  await q.waitForTimeout(400);
  const pose = appels.find((a) => a.ou === "POST-rp");
  const dit = await q.evaluate(() =>
    document.querySelector("[data-wm-rp-dit]")?.textContent?.trim()
  );
  dire(
    "SANS TITRE TAPÉ, LE TITRE SE PREND SUR LE SUJET — et l'entité se décode",
    pose?.corps?.titre === "L'auberge du pont" && pose?.corps?.sujet_id === 1450 &&
      demandes.includes("/t1450-"),
    JSON.stringify({ titre: pose?.corps?.titre, dit }),
  );
  await q.close();
}

{
  //  ── CE QUI SE VOIT PENDANT L'ATTENTE ────────────────────────────
  //
  //  C'EST LE DÉFAUT, ET IL EST ENTIER ICI. Une page de Forumactif met
  //  une à trois secondes à venir. Si l'écran ne dit rien, on reclique.
  const { q, appels } = await monter({ lesRp: RP, sujetLent: 900 });
  await q.click('[data-wm-carnet-onglet="mes-rp"]');
  await q.click('[data-wm-rp-vue="tableau"]');
  await q.waitForTimeout(300);
  await q.click("[data-wm-rp-ajout-ouvrir]");
  await q.fill(
    "[data-wm-rp-neuf-adresse]",
    "https://mysteryinrhode.forumactif.com/t1450-le-pont",
  );
  await q.click("[data-wm-rp-ajouter]");
  await q.waitForTimeout(250);
  const pendant = await q.evaluate(() => ({
    dit: document.querySelector("[data-wm-rp-dit]")?.textContent?.trim(),
    grise: document.querySelector("[data-wm-rp-ajouter]")?.disabled,
  }));
  dire(
    "PENDANT L'ATTENTE, LE BOUTON LE DIT ET SE GRISE",
    /cherche le titre/i.test(pendant.dit ?? "") && pendant.grise === true,
    JSON.stringify(pendant),
  );

  //  ── ET RECLIQUER NE PART PAS DEUX FOIS ──────────────────────────
  //
  //  Le second clic partait AVANT que `lignes` ait appris la carte : la
  //  base refusait la clé en double, et le seul mot qu'on lisait était
  //  « cette carte n'a pas pu être ajoutée ». C'est exactement ce que
  //  « je peux plus ajouter de cartes » décrivait.
  await q.evaluate(() => document.querySelector("[data-wm-rp-ajouter]").click());
  await q.waitForTimeout(1200);
  const apres = await q.evaluate(() => ({
    dit: document.querySelector("[data-wm-rp-dit]")?.textContent?.trim(),
    grise: document.querySelector("[data-wm-rp-ajouter]")?.disabled,
    adresse: document.querySelector("[data-wm-rp-neuf-adresse]")?.value,
  }));
  dire(
    "RECLIQUER PENDANT LE VOL N'ENVOIE RIEN DE PLUS",
    appels.filter((a) => a.ou === "POST-rp").length === 1,
    String(appels.filter((a) => a.ou === "POST-rp").length),
  );
  dire(
    "   et le bouton se rend après, le champ se vide, la carte est annoncée",
    apres.grise === false && apres.adresse === "" && /Ajouté/.test(apres.dit ?? ""),
    JSON.stringify(apres),
  );
  await q.close();
}

{
  //  ── LE SUJET MUET NE BLOQUE PAS LA CARTE ────────────────────────
  //
  //  Sujet supprimé, forum en panne : la carte part quand même, avec
  //  « Sujet 1450 », et la relève écrira le vrai titre au prochain
  //  passage. C'est ce que le commentaire promettait depuis le début.
  const { q, appels } = await monter({ lesRp: RP, titreMuet: true });
  await q.click('[data-wm-carnet-onglet="mes-rp"]');
  await q.click('[data-wm-rp-vue="tableau"]');
  await q.waitForTimeout(300);
  await q.click("[data-wm-rp-ajout-ouvrir]");
  await q.fill(
    "[data-wm-rp-neuf-adresse]",
    "https://mysteryinrhode.forumactif.com/t1450-le-pont",
  );
  await q.click("[data-wm-rp-ajouter]");
  await q.waitForTimeout(500);
  const pose = appels.find((a) => a.ou === "POST-rp");
  const vu = await q.evaluate(() => ({
    dit: document.querySelector("[data-wm-rp-dit]")?.textContent?.trim(),
    grise: document.querySelector("[data-wm-rp-ajouter]")?.disabled,
    titres: [...document.querySelectorAll(".wm-rp__carte-titre")].map((e) =>
      e.textContent.trim()
    ),
  }));
  dire(
    "UN SUJET MUET NE RETIENT PAS LA CARTE, et le bouton se rend",
    pose !== undefined && pose.corps.titre === "" && vu.grise === false &&
      /relève le remplira/i.test(vu.dit ?? ""),
    JSON.stringify({ titre: pose?.corps?.titre, dit: vu.dit }),
  );
  dire(
    "   et la carte s'affiche « Sujet 1450 » plutôt que vide",
    vu.titres.includes("Sujet 1450"),
    JSON.stringify(vu.titres),
  );
  await q.close();
}

// ══ MES OBJECTIFS DE MOTS (0092) ═══════════════════════════════════
//
//  « Ce serait bien d'avoir des objectifs de mots si on veut en
//  rajouter pour ce rp, pour ce jour, pour cette semaine ou ce
//  mois-ci. Avec des stats aussi de nombre de mots, de rps écrits dans
//  le jour, la semaine, le mois. » — 1er décembre.

{
  const { q } = await monter({
    brouillons: TROIS,
    monEcriture: {
      mots: { jour: 1770, semaine: 1770, mois: 4200 },
      rp: { jour: 2, semaine: 2, mois: 5 },
      objectifs: { rp: 600, jour: 1000 },
    },
  });
  await q.click('[data-wm-carnet-onglet="ecrire"]');
  await q.waitForTimeout(400);
  const vu = await q.evaluate(() => {
    const ligne = (portee) => {
      const li = document.querySelector(`[data-wm-ecrire-jauge="${portee}"]`);
      if (li === null) return null;
      const barre = li.querySelector(".wm-ecrire__barre");
      const part = li.querySelector(".wm-ecrire__barre-part");
      return {
        nom: li.querySelector(".wm-ecrire__jauge-nom")?.textContent,
        dit: li.querySelector("[data-wm-ecrire-jauge-dit]")?.textContent,
        rp: li.querySelector(".wm-ecrire__jauge-rp")?.textContent ?? null,
        barreVue: barre !== null && barre.hidden === false,
        //  CE QUI EST VRAIMENT PEINT, pas le style demandé : une barre
        //  à 100 % dans un cadre de zéro pixel ne montre rien.
        part: part === null ? 0 : part.getBoundingClientRect().width,
        cadre: barre === null ? 0 : barre.getBoundingClientRect().width,
        champ: li.querySelector("[data-wm-ecrire-objectif]")?.value ?? null,
      };
    };
    return {
      lignes: document.querySelectorAll("[data-wm-ecrire-jauge]").length,
      rp: ligne("rp"),
      jour: ligne("jour"),
      semaine: ligne("semaine"),
      mois: ligne("mois"),
      //  LA PHRASE D'HONNÊTETÉ EST DANS LA PAGE : le journal ne voit
      //  pas ce qui est tapé dans le formulaire du forum, et l'écran
      //  doit le dire.
      dit: document.querySelector(".wm-ecrire__objectifs .wm-carnet__bloc-dit")
        ?.textContent ?? "",
    };
  });
  dire(
    "LES QUATRE PORTÉES SONT LÀ, DANS L'ORDRE QU'ELLE A NOMMÉ",
    vu.lignes === 4 && vu.rp?.nom === "Ce RP" && vu.jour?.nom === "Aujourd'hui" &&
      vu.semaine?.nom === "Cette semaine" && vu.mois?.nom === "Ce mois-ci",
    JSON.stringify({
      lignes: vu.lignes,
      noms: [vu.rp?.nom, vu.jour?.nom, vu.semaine?.nom, vu.mois?.nom],
    }),
  );
  //  LES STATISTIQUES SE LISENT MÊME SANS OBJECTIF : c'est ce qu'elle
  //  demande en second, et ça vaut seul.
  dire(
    "   et les mots du jour, de la semaine et du mois se lisent",
    /1770 mots/.test(vu.jour?.dit ?? "") &&
      vu.semaine?.dit === "1770 mots" && vu.mois?.dit === "4200 mots",
    JSON.stringify({
      jour: vu.jour?.dit,
      semaine: vu.semaine?.dit,
      mois: vu.mois?.dit,
    }),
  );
  dire(
    "   et les RP comptent les sujets, pas les messages",
    vu.jour?.rp === "2 RP" && vu.mois?.rp === "5 RP" && vu.rp?.rp === null,
    JSON.stringify({ jour: vu.jour?.rp, mois: vu.mois?.rp, ceRp: vu.rp?.rp }),
  );
  //  L'OBJECTIF DÉPASSÉ SE DIT, ET LA BARRE SE BORNE : 1770 sur 1000
  //  ne peut pas déborder de son cadre.
  dire(
    "UN OBJECTIF ATTEINT LE DIT, ET LA BARRE NE DÉBORDE PAS",
    /objectif atteint \(1000\)/.test(vu.jour?.dit ?? "") &&
      vu.jour?.barreVue === true && vu.jour.cadre > 0 &&
      Math.abs(vu.jour.part - vu.jour.cadre) < 2,
    JSON.stringify({
      dit: vu.jour?.dit,
      part: vu.jour?.part,
      cadre: vu.jour?.cadre,
    }),
  );
  //  SANS CIBLE, PAS DE BARRE : une barre vide pour « pas d'objectif »
  //  dit le contraire de ce qu'elle montre.
  dire(
    "SANS OBJECTIF POSÉ, IL N'Y A PAS DE BARRE",
    vu.semaine?.barreVue === false && vu.mois?.barreVue === false &&
      vu.semaine?.champ === "" && vu.jour?.champ === "1000",
    JSON.stringify({
      semaine: vu.semaine?.barreVue,
      mois: vu.mois?.barreVue,
      champs: [vu.semaine?.champ, vu.jour?.champ],
    }),
  );
  dire(
    "   et la page dit ce que le journal ne voit pas",
    /formulaire du forum/.test(vu.dit),
    vu.dit.trim().slice(0, 90),
  );
  await q.close();
}

{
  //  ── « CE RP » SUIT LA FRAPPE, ET IL NE VIENT PAS DU JOURNAL ─────
  const { q, appels } = await monter({
    brouillons: TROIS,
    monEcriture: { mots: {}, rp: {}, objectifs: { rp: 10 } },
  });
  await q.click('[data-wm-carnet-onglet="ecrire"]');
  await q.waitForTimeout(400);
  const avant = appels.length;
  await q.fill("[data-wm-ecrire-corps]", "un deux trois quatre cinq");
  //  LA BARRE GLISSE EN 0,2 s : on mesure APRÈS, sinon on mesure le
  //  milieu de l'animation et le test tombe une fois sur deux.
  await q.waitForTimeout(450);
  const vu = await q.evaluate(() => {
    const li = document.querySelector('[data-wm-ecrire-jauge="rp"]');
    const part = li.querySelector(".wm-ecrire__barre-part");
    const cadre = li.querySelector(".wm-ecrire__barre");
    return {
      dit: li.querySelector("[data-wm-ecrire-jauge-dit]")?.textContent,
      //  LA MOITIÉ DE LA CIBLE, À DEUX PIXELS PRÈS.
      part: part.getBoundingClientRect().width,
      cadre: cadre.getBoundingClientRect().width,
      //  LE CHAMP EXISTE TOUJOURS : repeindre les quatre lignes à
      //  chaque lettre l'aurait détruit sous les doigts.
      champ: document.querySelector('[data-wm-ecrire-objectif="rp"]')?.value,
    };
  });
  dire(
    "« CE RP » COMPTE LE TEXTE OUVERT, SANS RIEN DEMANDER AU SERVEUR",
    vu.dit === "5 / 10 mots" && appels.length === avant &&
      Math.abs(vu.part - vu.cadre / 2) < 2 && vu.champ === "10",
    JSON.stringify({ ...vu, enPlus: appels.slice(avant).map((a) => a.ou) }),
  );
  await q.close();
}

{
  //  ── POSER UN OBJECTIF, ET L'EFFACER AVEC UN ZÉRO ────────────────
  const { q, appels } = await monter({ brouillons: TROIS });
  await q.click('[data-wm-carnet-onglet="ecrire"]');
  await q.waitForTimeout(400);
  await q.fill('[data-wm-ecrire-objectif="semaine"]', "5000");
  await q.dispatchEvent('[data-wm-ecrire-objectif="semaine"]', "change");
  await q.waitForTimeout(250);
  const pose = appels.findLast((a) => a.ou === "objectif-pose");
  const apres = await q.evaluate(() => ({
    barre: document.querySelector(
      '[data-wm-ecrire-jauge="semaine"] .wm-ecrire__barre',
    )?.hidden === false,
    dit: document.querySelector(
      '[data-wm-ecrire-jauge="semaine"] [data-wm-ecrire-jauge-dit]',
    )?.textContent,
  }));
  dire(
    "UN OBJECTIF POSÉ PART DANS LA BASE, ET LA BARRE APPARAÎT",
    pose !== undefined && pose.corps.portee === "semaine" &&
      pose.corps.mots === 5000 && apres.barre === true &&
      apres.dit === "0 / 5000 mots",
    JSON.stringify({ corps: pose?.corps, ...apres }),
  );
  //  LA DATE N'EST PAS ENVOYÉE : la colonne a son défaut, et le
  //  navigateur n'a pas le droit de l'écrire (0092).
  dire(
    "   et le navigateur n'envoie ni date ni colonne qu'il ne peut écrire",
    pose !== undefined &&
      Object.keys(pose.corps).sort().join() === "joueur_id,mots,portee",
    JSON.stringify(Object.keys(pose?.corps ?? {})),
  );
  await q.fill('[data-wm-ecrire-objectif="semaine"]', "0");
  await q.dispatchEvent('[data-wm-ecrire-objectif="semaine"]', "change");
  await q.waitForTimeout(250);
  const ote = appels.findLast((a) => a.ou === "objectif-ote");
  const vide = await q.evaluate(() => ({
    barre: document.querySelector(
      '[data-wm-ecrire-jauge="semaine"] .wm-ecrire__barre',
    )?.hidden === false,
    dit: document.querySelector(
      '[data-wm-ecrire-jauge="semaine"] [data-wm-ecrire-jauge-dit]',
    )?.textContent,
    champ: document.querySelector('[data-wm-ecrire-objectif="semaine"]')?.value,
  }));
  dire(
    "ZÉRO EFFACE L'OBJECTIF, ET L'ÉCRAN REVIENT À LA STATISTIQUE SEULE",
    ote !== undefined && ote.portee === "semaine" && vide.barre === false &&
      vide.dit === "0 mot" && vide.champ === "",
    JSON.stringify({ ote: ote?.portee, ...vide }),
  );
  //  CE QUI N'EST PAS UN NOMBRE NE PART PAS, et le champ se remet
  //  seul : un message d'erreur pour un objectif mal tapé serait du
  //  bruit.
  const comptePose = appels.filter((a) => a.ou === "objectif-pose").length;
  await q.fill('[data-wm-ecrire-objectif="mois"]', "99999999");
  await q.dispatchEvent('[data-wm-ecrire-objectif="mois"]', "change");
  await q.waitForTimeout(250);
  const refus = await q.evaluate(() =>
    document.querySelector('[data-wm-ecrire-objectif="mois"]')?.value
  );
  dire(
    "   et un objectif absurde ne part pas, le champ se remet seul",
    refus === "" &&
      appels.filter((a) => a.ou === "objectif-pose").length === comptePose,
    JSON.stringify({ champ: refus }),
  );
  await q.close();
}

{
  //  ── L'ENVOI NOTE L'ÉCRITURE, UNE SEULE FOIS ─────────────────────
  //
  //  C'est le seul instant où quelqu'un sait combien de mots viennent
  //  d'être écrits. Deux clics sur le même texte ne comptent pas deux
  //  fois : le même texte envoyé deux fois est le même texte.
  const { q, appels } = await monter({
    brouillons: TROIS,
    monEcriture: { mots: { jour: 100 }, rp: { jour: 1 }, objectifs: {} },
  });
  await q.click('[data-wm-carnet-onglet="ecrire"]');
  await q.waitForTimeout(400);
  await q.evaluate(() => {
    //  LE SUJET NE S'OUVRE PAS DANS LA MESURE : on ne mesure pas
    //  Forumactif, on mesure ce qui part dans la base et ce qui est
    //  laissé pour la page d'arrivée.
    globalThis.__ouvert = [];
    globalThis.open = (u) => {
      globalThis.__ouvert.push(u);
      return null;
    };
  });
  await q.fill("[data-wm-ecrire-corps]", "un deux trois quatre");
  await q.waitForTimeout(150);
  await q.click("[data-wm-ecrire-envoyer]");
  await q.waitForTimeout(300);
  await q.click("[data-wm-ecrire-envoyer]");
  await q.waitForTimeout(300);
  //  ── LA PASSATION, ET L'ADRESSE DU SUJET ─────────────────────────
  //
  //  « Ça le colle dans le bloc de réponse rapide et on a les options
  //  habituelles en dessous » : on va donc AU SUJET, où vivent les
  //  options, et pas au grand formulaire de réponse, qui n'en a
  //  aucune. Le texte, lui, passe par `localStorage` — même origine.
  const passe = await q.evaluate(() => ({
    ouvert: globalThis.__ouvert,
    laisse: JSON.parse(localStorage.getItem("wm.carnet.passation") ?? "null"),
    etat: document.querySelector("[data-wm-ecrire-etat]")?.textContent,
  }));
  dire(
    "ENVOYER EMMÈNE AU SUJET, ET Y LAISSE LE TEXTE",
    passe.ouvert[0] === "/t1002-" && passe.laisse?.sujet === 1002 &&
      passe.laisse?.corps === "un deux trois quatre" &&
      /réponse rapide/.test(passe.etat ?? ""),
    JSON.stringify(passe),
  );
  const notes = appels.filter((a) => a.ou === "ecriture-notee");
  const relu = await q.evaluate(() =>
    document.querySelector(
      '[data-wm-ecrire-jauge="jour"] [data-wm-ecrire-jauge-dit]',
    )?.textContent
  );
  dire(
    "ENVOYER NOTE LES MOTS DANS LE JOURNAL, ET UNE SEULE FOIS",
    notes.length === 1 && notes[0].corps.mots === 4 &&
      notes[0].corps.sujet_id === 1002,
    JSON.stringify({ combien: notes.length, corps: notes[0]?.corps }),
  );
  dire(
    "   et le chiffre du jour se relit tout seul après l'envoi",
    relu === "104 mots",
    String(relu),
  );
  dire(
    "   et la date n'est pas envoyée : la base la pose",
    notes[0] !== undefined &&
      Object.keys(notes[0].corps).sort().join() === "joueur_id,mots,sujet_id",
    JSON.stringify(Object.keys(notes[0]?.corps ?? {})),
  );
  await q.close();
}

// ══ OÙ ÇA PART (0093) ══════════════════════════════════════════════
//
//  « Pouvoir ajouter un titre au sujet si on veut. Pouvoir ouvrir un
//  nouveau sujet et sélectionner l'endroit où on veut le poster dans
//  le forum. Pouvoir répondre à un de nos rps (soit on récupère ce
//  qu'il y a dans "mes rps", soit on met directement le lien). »
//  — 1er décembre.

{
  //  LES FORUMS VIENNENT DES VRAIS FICHIERS : le décor sert
  //  `data/carte.json` et `data/forums.json` tels qu'ils sont dans le
  //  dépôt. Un menu bâti sur une liste inventée ne dirait pas si les
  //  vingt-six lieux y entrent vraiment.
  const { q } = await monter({ brouillons: TROIS, lesRp: RP });
  await q.click('[data-wm-carnet-onglet="ecrire"]');
  await q.waitForTimeout(500);
  const vu = await q.evaluate(() => {
    const forum = document.querySelector("[data-wm-ecrire-forum]");
    const groupes = [...forum.querySelectorAll("optgroup")];
    return {
      //  LE BROUILLON 1 A UN SUJET : c'est une réponse, et la voie
      //  s'ouvre là-dessus.
      voie: [...document.querySelectorAll("[data-wm-ecrire-ou-mode]")]
        .find((b) => b.getAttribute("aria-pressed") === "true")
        ?.getAttribute("data-wm-ecrire-ou-mode"),
      nouveauVu: document.querySelector('[data-wm-ecrire-ou-voie="nouveau"]')
        ?.hidden === false,
      reponseVue: document.querySelector('[data-wm-ecrire-ou-voie="reponse"]')
        ?.hidden === false,
      dit: document.querySelector("[data-wm-ecrire-ou-dit]")?.textContent,
      familles: groupes.map((g) => g.label),
      combien: forum.querySelectorAll("option").length,
      //  LES MONTAGNES EMBRUMÉES SONT LE FORUM 34 dans `carte.json`.
      montagnes: [...forum.querySelectorAll("option")]
        .find((o) => o.textContent === "Montagnes Embrumées")?.value,
      //  MES RP REMPLISSENT LEUR MENU, les clôturés en moins.
      mesRp: [...document.querySelectorAll("[data-wm-ecrire-mon-rp] option")]
        .map((o) => o.textContent),
      choisi: document.querySelector("[data-wm-ecrire-mon-rp]")?.value,
    };
  });
  dire(
    "LE BROUILLON QUI A UN SUJET S'OUVRE SUR « RÉPONDRE À UN RP »",
    vu.voie === "reponse" && vu.reponseVue === true && vu.nouveauVu === false &&
      vu.dit === "Réponse dans le sujet 1002",
    JSON.stringify({
      voie: vu.voie,
      nouveau: vu.nouveauVu,
      reponse: vu.reponseVue,
      dit: vu.dit,
    }),
  );
  dire(
    "LE MENU DES FORUMS EST GROUPÉ PAR FAMILLE, ET IL VIENT DES FICHIERS",
    vu.familles[0] === "zone sauvage" && vu.familles.includes("ville") &&
      vu.familles.includes("ligue") && vu.combien > 26 &&
      vu.montagnes === "34",
    JSON.stringify({
      familles: vu.familles,
      combien: vu.combien,
      montagnes: vu.montagnes,
    }),
  );
  //  LE SUJET 1002 N'EST PAS DANS MES RP — la relève ne l'a pas vu
  //  passer —, donc rien n'est sélectionné, et c'est juste : le
  //  brouillon le porte quand même.
  dire(
    "MES RP REMPLISSENT LEUR MENU, SANS LES CLÔTURÉS",
    vu.mesRp.includes("La brume ne lève pas") &&
      vu.mesRp.includes("Un café, deux silences") && vu.choisi === "",
    JSON.stringify({ mesRp: vu.mesRp, choisi: vu.choisi }),
  );
  await q.close();
}

{
  //  ── CHOISIR UN FORUM, ÉCRIRE UN TITRE, ET LES RETROUVER EN BASE ──
  const { q, appels } = await monter({ brouillons: TROIS, lesRp: RP });
  await q.click('[data-wm-carnet-onglet="ecrire"]');
  await q.waitForTimeout(500);
  //  LA PLACE 3 EST LIBRE : un nouveau sujet, donc. Les trois places
  //  vivent dans leur volet — et en choisir une ramène au texte.
  await q.click('[data-wm-ecrire-onglet="brouillons"]');
  await q.click("[data-wm-ecrire-places] li:nth-child(3) button");
  await q.waitForTimeout(150);
  const revenu = await q.evaluate(() =>
    document.querySelector('[data-wm-ecrire-volet="texte"]')?.hidden === false
  );
  dire("OUVRIR UNE PLACE RAMÈNE AU TEXTE", revenu === true, String(revenu));
  await q.selectOption("[data-wm-ecrire-forum]", "34");
  await q.fill("[data-wm-ecrire-titre]", "La neige tombe tard");
  await q.waitForTimeout(2600);
  const ecrit = appels.findLast((a) => a.ou === "ecrire");
  const vu = await q.evaluate(() => ({
    dit: document.querySelector("[data-wm-ecrire-ou-dit]")?.textContent,
    bouton: document.querySelector("[data-wm-ecrire-envoyer]")?.textContent?.trim(),
    place: document.querySelector(
      "[data-wm-ecrire-places] li:nth-child(3) .wm-ecrire__place-nom",
    )?.textContent,
  }));
  dire(
    "LE FORUM ET LE TITRE PARTENT DANS LE BROUILLON",
    ecrit !== undefined && ecrit.corps.forum_id === 34 &&
      ecrit.corps.titre === "La neige tombe tard" &&
      ecrit.corps.sujet_id === null && ecrit.corps.place === 3,
    JSON.stringify(ecrit?.corps),
  );
  dire(
    "   et l'écran dit où ça part, en mots, avec le titre dans la place",
    vu.dit === "Nouveau sujet dans Montagnes Embrumées" &&
      vu.bouton === "Ouvrir un nouveau sujet →" &&
      vu.place === "La neige tombe tard",
    JSON.stringify(vu),
  );
  //  ── L'ADRESSE DU FORMULAIRE PORTE LE FORUM CHOISI ───────────────
  const adresse = await q.evaluate(async () => {
    let vue = null;
    globalThis.open = (u) => {
      vue = u;
      return null;
    };
    document.querySelector("[data-wm-ecrire-envoyer]").click();
    await new Promise((r) => setTimeout(r, 200));
    return vue;
  });
  dire(
    "   et le formulaire s'ouvre sur CE forum, pas sur celui de départ",
    adresse === "/post?mode=newtopic&f=34",
    String(adresse),
  );
  await q.close();
}

{
  //  ── RÉPONDRE PAR LE LIEN COLLÉ ──────────────────────────────────
  //
  //  « soit on récupère ce qu'il y a dans "mes rps", soit on met
  //  directement le lien ». Les deux voies, et la seconde n'est pas un
  //  repli : on répond parfois à un sujet que la relève n'a pas vu.
  const { q, appels } = await monter({ brouillons: TROIS, lesRp: RP });
  await q.click('[data-wm-carnet-onglet="ecrire"]');
  await q.waitForTimeout(500);
  await q.click('[data-wm-ecrire-ou-mode="reponse"]');
  await q.fill(
    "[data-wm-ecrire-lien]",
    "https://mysteryinrhode.forumactif.com/t1021-trainer-card-de-jake-dalziel#15755",
  );
  await q.dispatchEvent("[data-wm-ecrire-lien]", "change");
  await q.waitForTimeout(2600);
  const ecrit = appels.findLast((a) => a.ou === "ecrire");
  const vu = await q.evaluate(() => ({
    dit: document.querySelector("[data-wm-ecrire-ou-dit]")?.textContent,
    bouton: document.querySelector("[data-wm-ecrire-envoyer]")?.textContent?.trim(),
  }));
  dire(
    "UN LIEN COLLÉ DONNE LE SUJET, ET IL PART DANS LE BROUILLON",
    ecrit !== undefined && ecrit.corps.sujet_id === 1021 &&
      vu.dit === "Réponse dans le sujet 1021" &&
      vu.bouton === "Envoyer dans le sujet →",
    JSON.stringify({ corps: ecrit?.corps, ...vu }),
  );
  //  CE QUI NE SE LIT PAS NE CHANGE RIEN, et l'écran le dit sans
  //  effacer ce qui était choisi.
  const avant = appels.filter((a) => a.ou === "ecrire").length;
  await q.fill("[data-wm-ecrire-lien]", "trois mots sans numéro");
  await q.dispatchEvent("[data-wm-ecrire-lien]", "change");
  await q.waitForTimeout(2600);
  const refus = await q.evaluate(() => ({
    dit: document.querySelector("[data-wm-ecrire-ou-dit]")?.textContent,
    bouton: document.querySelector("[data-wm-ecrire-envoyer]")?.textContent?.trim(),
  }));
  dire(
    "   et un lien illisible ne change pas la destination",
    refus.dit === "Ce lien ne porte pas de numéro de sujet" &&
      refus.bouton === "Envoyer dans le sujet →" &&
      appels.filter((a) => a.ou === "ecrire").length === avant,
    JSON.stringify(refus),
  );
  //  ── REVENIR À « UN NOUVEAU SUJET » OUBLIE LE SUJET ──────────────
  await q.click('[data-wm-ecrire-ou-mode="nouveau"]');
  await q.waitForTimeout(2600);
  const rendu = appels.findLast((a) => a.ou === "ecrire");
  const apres = await q.evaluate(() =>
    document.querySelector("[data-wm-ecrire-ou-dit]")?.textContent
  );
  dire(
    "CHOISIR « UN NOUVEAU SUJET » OUBLIE LE SUJET, ET LE DIT",
    rendu !== undefined && rendu.corps.sujet_id === null &&
      apres === "Nouveau sujet — le forum n'est pas encore choisi",
    JSON.stringify({ corps: rendu?.corps, dit: apres }),
  );
  await q.close();
}

{
  //  ── CHOISIR UN DE SES RP DANS LE MENU ───────────────────────────
  const { q, appels } = await monter({ brouillons: TROIS, lesRp: RP });
  await q.click('[data-wm-carnet-onglet="ecrire"]');
  await q.waitForTimeout(500);
  await q.click('[data-wm-ecrire-ou-mode="reponse"]');
  await q.selectOption("[data-wm-ecrire-mon-rp]", "977");
  await q.waitForTimeout(2600);
  const ecrit = appels.findLast((a) => a.ou === "ecrire");
  const vu = await q.evaluate(() => ({
    dit: document.querySelector("[data-wm-ecrire-ou-dit]")?.textContent,
    lien: document.querySelector("[data-wm-ecrire-lien]")?.value,
  }));
  dire(
    "UN RP CHOISI DANS LE MENU DONNE SON SUJET, ET VIDE LE CHAMP DU LIEN",
    ecrit !== undefined && ecrit.corps.sujet_id === 977 &&
      vu.dit === "Réponse dans le sujet 977" && vu.lien === "",
    JSON.stringify({ corps: ecrit?.corps, ...vu }),
  );
  await q.close();
}

// ══ CE QUE TU FAIS, DEPUIS LE CARNET ═══════════════════════════════
//
//  « Ce serait bien aussi de pouvoir "faire apparaître", combattre,
//  fouiller, avoir les mêmes options que dans un sujet. » — 1er
//  décembre, et « tu fais les 2 ».
//
//  LE BLOC EST ÉCRIT DANS LE TEXTE, et c'est ce que la barre du sujet
//  lit pour s'ouvrir sur l'état du message : une seule vérité.

{
  const { q, appels } = await monter({ brouillons: TROIS, lesRp: RP });
  await q.click('[data-wm-carnet-onglet="ecrire"]');
  await q.waitForTimeout(500);
  //  LA PLACE 3 EST LIBRE : un nouveau sujet, dont on choisit le lieu.
  await q.click('[data-wm-ecrire-onglet="brouillons"]');
  await q.click("[data-wm-ecrire-places] li:nth-child(3) button");
  await q.waitForTimeout(150);
  //  PHENACIT EST UNE VILLE (forum 5) : pas d'options.
  await q.selectOption("[data-wm-ecrire-forum]", "5");
  await q.waitForTimeout(200);
  const enVille = await q.evaluate(() =>
    document.querySelector("[data-wm-ecrire-options]")?.hidden
  );
  dire(
    "EN VILLE, AUCUNE OPTION : la relève ne lit rien hors des zones",
    enVille === true,
    String(enVille),
  );
  //  LES MONTAGNES EMBRUMÉES SONT UNE ZONE SAUVAGE (forum 34).
  await q.selectOption("[data-wm-ecrire-forum]", "34");
  await q.waitForTimeout(200);
  const vu = await q.evaluate(() => ({
    cache: document.querySelector("[data-wm-ecrire-options]")?.hidden,
    mots: [...document.querySelectorAll("[data-wm-ecrire-action]")].map((b) => b.textContent),
    choisi: [...document.querySelectorAll("[data-wm-ecrire-action]")]
      .find((b) => b.getAttribute("aria-pressed") === "true")
      ?.getAttribute("data-wm-ecrire-action"),
    dit: document.querySelector("[data-wm-ecrire-actions-dit]")?.textContent,
  }));
  dire(
    "DANS UNE ZONE, TROIS OPTIONS, « NE RIEN FAIRE » COCHÉE",
    vu.cache === false && vu.choisi === "rien" &&
      vu.mots.join(" · ") ===
        "Ne rien faire · Faire apparaître un Pokémon · Fouiller la zone",
    JSON.stringify(vu),
  );
  //  ET LES CINQ DU COMBAT NE SONT PAS LÀ : elles demandent un combat
  //  ouvert, et laquelle. L'écran le dit au lieu de les proposer.
  dire(
    "   et l'écran dit où sont restées les options de combat",
    /combat restent dans le sujet/.test(vu.dit ?? ""),
    JSON.stringify({ dit: vu.dit }),
  );

  // ── UN CLIC ÉCRIT LE BLOC DANS LE TEXTE ────────────────────────
  await q.fill("[data-wm-ecrire-corps]", "Elle écarte les roseaux.");
  await q.waitForTimeout(100);
  await q.click('[data-wm-ecrire-action="fouiller"]');
  await q.waitForTimeout(2600);
  const apres = await q.evaluate(() => ({
    corps: document.querySelector("[data-wm-ecrire-corps]")?.value,
    choisi: [...document.querySelectorAll("[data-wm-ecrire-action]")]
      .find((b) => b.getAttribute("aria-pressed") === "true")
      ?.getAttribute("data-wm-ecrire-action"),
    mots: document.querySelector("[data-wm-ecrire-mots]")?.textContent,
  }));
  const ecrit = appels.findLast((a) => a.ou === "ecrire");
  dire(
    "FOUILLER ÉCRIT SON BLOC DANS LE TEXTE, ET LE BOUTON SE COCHE",
    apres.corps === "Elle écarte les roseaux.\n\n[[WM-ACTION:fouiller]]" &&
      apres.choisi === "fouiller",
    JSON.stringify(apres),
  );
  dire(
    "   et le texte part en base avec, comme une frappe ordinaire",
    ecrit !== undefined && /WM-ACTION:fouiller/.test(ecrit.corps.corps ?? ""),
    JSON.stringify({ corps: ecrit?.corps?.corps }),
  );
  //  ── EFFACER LE BLOC À LA MAIN DÉCOCHE ──────────────────────────
  await q.fill("[data-wm-ecrire-corps]", "Elle écarte les roseaux.");
  await q.waitForTimeout(150);
  const rendu = await q.evaluate(() =>
    [...document.querySelectorAll("[data-wm-ecrire-action]")]
      .find((b) => b.getAttribute("aria-pressed") === "true")
      ?.getAttribute("data-wm-ecrire-action")
  );
  dire(
    "EFFACER LE BLOC À LA MAIN DÉCOCHE LE BOUTON",
    rendu === "rien",
    String(rendu),
  );
  //  ── ET UN SECOND CLIC ANNULE ───────────────────────────────────
  await q.click('[data-wm-ecrire-action="chercher"]');
  await q.waitForTimeout(150);
  await q.click('[data-wm-ecrire-action="chercher"]');
  await q.waitForTimeout(150);
  const bascule = await q.evaluate(() => ({
    corps: document.querySelector("[data-wm-ecrire-corps]")?.value,
    choisi: [...document.querySelectorAll("[data-wm-ecrire-action]")]
      .find((b) => b.getAttribute("aria-pressed") === "true")
      ?.getAttribute("data-wm-ecrire-action"),
  }));
  dire(
    "   et cliquer deux fois annule, comme dans le sujet",
    bascule.corps === "Elle écarte les roseaux." && bascule.choisi === "rien",
    JSON.stringify(bascule),
  );
  await q.close();
}

// ════════════════════════════════════════════════════════════════════
//  PRÊTS À ÉVOLUER, ET LA PIERRE DANS LE SAC
// ════════════════════════════════════════════════════════════════════
//
//  « Dans le dashboard, afficher aussi les pokémons que l'on peut
//  faire évoluer (via des niveaux seulement). Les pokémons que l'on
//  peut évoluer par pierre, ça affiche dans le sac, quand on veut
//  l'utiliser, quels pokémons sont aptes. » — 3 décembre.
//
//  LE DÉCOR EST À PART, et pas ajouté au carnet d'essai partagé :
//  celui-ci sert à une trentaine de contrôles qui comptent des places
//  d'équipe et des objets, et leur ajouter une bête de plus ferait
//  rougir des essais qui n'ont rien à voir.
//
//  LES NUMÉROS SONT LES VRAIS, lus dans `data/evolutions.json` :
//  Carapuce (7) évolue au niveau 16, Goupix (37) par Pierre Feu
//  (990080), Pikachu (25) par Pierre Foudre (990082). Un décor aux
//  numéros inventés passerait contre un fichier qui dit autre chose.
console.log("\n── prêts à évoluer ──");
{
  const bete = (id, especeId, niveau, extra = {}) => ({
    id,
    especeId,
    surnom: null,
    niveau,
    xp: 0,
    sexe: "M",
    obscur: false,
    etoiles: null,
    emplacement: "equipe",
    boite: 0,
    place: null,
    captureLe: "2026-06-14T10:00:00Z",
    captureDans: 34,
    enPension: false,
    ...extra,
  });
  const reponse = {
    ...CARNET,
    pokemon: [
      //  PRÊT : Carapuce au niveau 20, seuil 16.
      bete("e1", 7, 20, { place: 1 }),
      //  PAS PRÊT : le même, au niveau 15.
      bete("e2", 7, 15, { place: 2 }),
      //  PAS PRÊT NON PLUS, et c'est l'autre moitié de la demande :
      //  Goupix évolue par PIERRE, à n'importe quel niveau. Il n'a
      //  rien à faire dans le tableau de bord.
      bete("e3", 37, 40, { place: 3 }),
      //  OBSCUR : il n'évolue pas, sa jauge est une conscience.
      bete("e4", 7, 40, { place: 4, obscur: true, etoiles: 2 }),
      //  EN PENSION : il n'est pas là.
      bete("e5", 7, 40, { place: 5, enPension: true }),
      //  EN BOÎTE : il évolue aussi, et c'est là qu'on l'oublie.
      bete("e6", 25, 40, { emplacement: "boite", boite: 1, place: 1 }),
    ],
    sac: [
      { objetId: 990080, quantite: 2 },
      { objetId: 990082, quantite: 1 },
      //  UNE SUPER BALL : elle ne fait évoluer personne, donc elle ne
      //  doit porter AUCUNE phrase — ni « voici qui », ni « personne ».
      { objetId: 990002, quantite: 5 },
    ],
  };
  const { q } = await monter({ reponse });
  await q.waitForTimeout(400);

  const vu = await q.evaluate(() =>
    [...document.querySelectorAll('[data-wm-dash-quoi="evolution"] .wm-dash__chose-titre')]
      .map((e) => e.textContent)
  );
  dire(
    "« À FAIRE » NE PORTE QUE CELUI QUI A LE NIVEAU, et il dit vers quoi",
    vu.length === 1 && vu[0] === "Carapuce peut évoluer en Carabaffe",
    JSON.stringify(vu),
  );

  //  ── LE SAC, LA PIERRE EN MAIN ───────────────────────────────────
  //
  //  « Les pokémons que l'on peut évoluer par pierre, ça affiche dans
  //  le sac, QUAND ON VEUT L'UTILISER, quels pokémons sont aptes. »
  //  — 3 décembre. La réponse est donc dans la fiche, après le clic,
  //  et plus sous chaque ligne : trente objets qui disent chacun qui
  //  peut s'en servir, c'est trente réponses à une question qu'on n'a
  //  pas posée.
  await q.click('[data-wm-carnet-onglet="mon-sac"]');
  await q.waitForTimeout(250);

  /** Ouvre un objet par son nom, et rend ce que sa fiche dit. */
  const ouvrir = async (nom) => {
    const trouve = await q.evaluate((cherche) => {
      const b = [...document.querySelectorAll("[data-wm-carnet-sac] .wm-carnet__case-objet")]
        .find((x) => (x.getAttribute("aria-label") ?? "").startsWith(cherche + ","));
      if (b === undefined) return false;
      b.click();
      return true;
    }, nom);
    if (!trouve) return null;
    await q.waitForTimeout(80);
    return await q.evaluate(() => {
      const f = document.querySelector("[data-wm-carnet-sac-fiche]");
      return {
        nom: f?.querySelector(".wm-carnet__sac-nom")?.textContent?.trim() ?? "",
        titres: [...(f?.querySelectorAll(".wm-carnet__sac-titre") ?? [])].map((e) =>
          e.textContent.trim()
        ),
        aptes: [...(f?.querySelectorAll(".wm-carnet__sac-aptes li") ?? [])].map((li) => ({
          nom: li.querySelector(".wm-carnet__sac-apte-nom")?.textContent?.trim() ?? "",
          vers: li.querySelector(".wm-carnet__sac-apte-vers")?.textContent?.trim() ?? "",
        })),
        dit: [...(f?.querySelectorAll(".wm-carnet__sac-dit") ?? [])].map((e) =>
          e.textContent.trim()
        ),
      };
    });
  };

  const pierreFeu = await ouvrir("Pierre Feu");
  dire(
    "LA PIERRE FEU DIT QUI PEUT S'EN SERVIR, et vers quoi",
    pierreFeu !== null && pierreFeu.titres.includes("Qui peut s'en servir") &&
      pierreFeu.aptes.some((a) => /Goupix/.test(a.nom) && /Feunard/.test(a.vers)),
    JSON.stringify(pierreFeu),
  );
  dire(
    "et elle trouve un pokémon de niveau 40 comme un de niveau 5 — la pierre décide",
    pierreFeu !== null && pierreFeu.aptes.every((a) => !/niv/.test(a.nom + a.vers)),
    JSON.stringify(pierreFeu?.aptes),
  );

  const pierreFoudre = await ouvrir("Pierre Foudre");
  dire(
    "LA PIERRE FOUDRE TROUVE CELUI DE LA BOÎTE, qu'on oublie justement là",
    pierreFoudre !== null &&
      pierreFoudre.aptes.some((a) => /Pikachu|Raichu/.test(a.nom + a.vers)),
    JSON.stringify(pierreFoudre),
  );

  const sansRapport = await ouvrir("Super Ball");
  dire(
    "ET UN OBJET QUI NE FAIT ÉVOLUER PERSONNE NE DIT RIEN DU TOUT",
    sansRapport !== null && !sansRapport.titres.includes("Qui peut s'en servir") &&
      sansRapport.aptes.length === 0,
    JSON.stringify(sansRapport),
  );
  await q.close();
}

//  ── ET SANS PERSONNE DE PRÊT, PAS DE BLOC ─────────────────────────
//
//  Un cadre vide sous « Mon équipe » se lit comme un manque, pas comme
//  « personne pour l'instant ».
{
  const { q } = await monter({
    reponse: {
      ...CARNET,
      pokemon: [{
        id: "z1",
        especeId: 7,
        surnom: null,
        niveau: 10,
        xp: 0,
        sexe: "M",
        obscur: false,
        etoiles: null,
        emplacement: "equipe",
        boite: 0,
        place: 1,
        captureLe: "2026-06-14T10:00:00Z",
        captureDans: 34,
        enPension: false,
      }],
      sac: [],
    },
  });
  await q.waitForTimeout(400);
  const cache = await q.evaluate(() =>
    document.querySelector('[data-wm-dash-quoi="evolution"]') === null
  );
  dire("PERSONNE DE PRÊT, PAS DE LIGNE", cache === true, String(cache));
  await q.close();
}

/*  ── LES QUINZE BOÎTES ET LE GLISSER-DÉPOSER (14 décembre) ─────────

    « Tu peux rajouter un drag & drop dans les boîtes pour mettre les
    pokémons dans le sac ou dans l'équipe ? » · « Fait une quinzaine de
    boîtes aussi, on risque d'avoir beaucoup de pokémons + le taux de
    remplissage de chaque boîte » · « Est-ce qu'il faut valider quelque
    part ou avoir une info comme quoi c'est enregistré ? »

    CE QUI NE SE MESURE QUE DANS UN NAVIGATEUR : qu'un glisser
    aboutisse. Le calcul du remplissage est pur et vit dans
    `src/navigateur/carnet.test.ts` ; ici on regarde si le geste marche,
    si la case visée se signale, et si la phrase d'accusé arrive.

    `dragTo` DE PLAYWRIGHT FAIT UN VRAI GLISSER HTML5 dans Chromium :
    `dragstart`, `dragover`, `drop`. Un harnais qui appellerait
    `dispatchEvent` à la main mesurerait notre propre code d'essai. */
/*  ── LE SPRITE DU DÉTAIL, ÉTIRÉ PENDANT DEUX SEMAINES ─────────────

    « Quand je clique sur un pokémon, son sprite est étiré dans les
    infos du pokémon » — 14 décembre.

    LE HARNAIS MESURAIT DÉJÀ CE DÉFAUT, mais sur la place d'équipe
    seulement (1er décembre). La règle du détail, douze lignes plus bas
    dans la même feuille, n'a jamais été regardée — et elle avait le
    même trou : une boîte carrée sans `object-fit` vaut `fill`.

    ON MESURE LE RAPPORT DU DESSIN, pas la déclaration CSS. Lire
    `object-fit: scale-down` dans la feuille ne dirait rien du résultat ;
    ce qu'on veut savoir, c'est si Absol garde ses proportions. */
console.log("\n── le sprite du détail ──");
{
  const { q } = await monter();
  await q.click('[data-wm-carnet-onglet="mes-boites"]');
  await q.waitForTimeout(250);
  //  ON OUVRE LE DÉTAIL en choisissant un pokémon de l'équipe.
  await q.locator(".wm-boites__place:not(.wm-boites__place--vide)").first().click();
  await q.waitForTimeout(250);

  const vu = await q.evaluate(() => {
    const img = document.querySelector(".wm-boites__detail img");
    if (img === null) return { pas: "aucune image dans le détail" };
    const b = img.getBoundingClientRect();
    return {
      fit: getComputedStyle(img).objectFit,
      boite: [Math.round(b.width), Math.round(b.height)],
      nat: [img.naturalWidth, img.naturalHeight],
      charge: img.naturalWidth > 0,
    };
  });

  dire(
    "le détail montre un sprite",
    vu.pas === undefined && vu.charge === true,
    JSON.stringify(vu),
  );
  if (vu.pas === undefined && vu.charge) {
    //  LE RAPPORT DU DESSIN DOIT ÊTRE CELUI DU FICHIER. Avec `fill`,
    //  il devient celui de la case — 1:1 — quel que soit le pokémon.
    const rNat = vu.nat[0] / vu.nat[1];
    dire(
      "ET IL GARDE SES PROPORTIONS, il n'est pas tiré aux quatre coins",
      vu.fit === "scale-down" || vu.fit === "contain",
      JSON.stringify({ ...vu, rapportDuFichier: Number(rNat.toFixed(2)) }),
    );
    //  ET IL TIENT DANS SA CASE : `scale-down` ne grandit jamais, donc
    //  un sprite plus petit que 96 reste plus petit.
    dire(
      "ET IL NE DÉBORDE PAS DE SA CASE",
      vu.boite[0] <= 96 && vu.boite[1] <= 96,
      JSON.stringify(vu.boite),
    );
  }
  await q.close();
}

console.log("\n── les quinze boîtes ──");
{
  const { q } = await monter();
  await q.click('[data-wm-carnet-onglet="mes-boites"]');
  await q.waitForTimeout(250);

  const onglets = await q.evaluate(() =>
    [...document.querySelectorAll("[data-wm-boites-onglet]")].map((b) => ({
      no: b.getAttribute("data-wm-boites-onglet"),
      n: b.querySelector(".wm-boites__boite-n")?.textContent?.trim(),
      compte: b.querySelector(".wm-boites__boite-compte")?.textContent?.trim(),
      jauge: b.querySelector(".wm-boites__boite-jauge > span")?.style.width,
      lu: b.getAttribute("aria-label"),
    }))
  );
  dire(
    "QUINZE BOÎTES DANS LA COLONNE",
    onglets.length === 15 && onglets[0].n === "1" && onglets[14].n === "15",
    JSON.stringify(onglets.slice(0, 2)),
  );
  //  LE COMPTE EST LE NOMBRE SEUL : le « / 30 » est porté par la jauge,
  //  et répété quinze fois il ne disait plus rien.
  dire(
    "CHACUNE PORTE SON COMPTE",
    onglets.every((o) => /^\d+$/.test(o.compte ?? "")),
    JSON.stringify(onglets.map((o) => o.compte)),
  );
  //  ── LA JAUGE PORTE VRAIMENT LA MESURE ──────────────────────────
  //
  //  C'est le contrôle qui compte : une barre qui serait toujours à
  //  100 % passerait l'œil et mentirait. On compare sa largeur au
  //  compte, boîte par boîte.
  dire(
    "ET SA JAUGE DIT LE MÊME CHIFFRE QUE SON COMPTE",
    onglets.every((o) => o.jauge === `${Math.round((Number(o.compte) / 30) * 100)}%`),
    JSON.stringify(onglets.map((o) => [o.compte, o.jauge])),
  );
  //  LU À VOIX HAUTE, LES DEUX CHOSES SE SUIVENT : deux `<span>` côte à
  //  côte se liraient « Boîte 3 12 30 ».
  //  LE NUMÉRO SEUL NE SE LIT PAS À VOIX HAUTE : « 3 » n'est pas une
  //  destination. L'alternative porte la phrase entière.
  dire(
    "ET ELLE SE LIT À VOIX HAUTE",
    /^Boîte 1, \d+ sur 30$/.test(onglets[0].lu ?? ""),
    onglets[0].lu ?? "",
  );

  const total = await q.evaluate(() =>
    document.querySelector("[data-wm-boites-dit]")?.textContent?.trim() ?? ""
  );
  //  LE TOTAL SUIT LE NOMBRE DE BOÎTES : il disait « sur 90 places »,
  //  trois fois trente, écrit en dur.
  dire("LE TOTAL COMPTE QUINZE BOÎTES", /450 places/.test(total), total);

  await q.close();
}

{
  //  ── LE GLISSER D'UNE CASE DE BOÎTE VERS L'ÉQUIPE ────────────────
  const { q, appels } = await monter();
  await q.click('[data-wm-carnet-onglet="mes-boites"]');
  await q.waitForTimeout(250);

  //  LA BOÎTE 2 PORTE LE POKÉMON RANGÉ, et c'est la 1 qui s'ouvre. Un
  //  harnais qui cherche une case pleine sans changer d'onglet ne
  //  trouve rien — et c'est ce qu'il a fait au premier passage.
  await q.click('[data-wm-boites-onglet="2"]');
  await q.waitForTimeout(200);

  const depart = q.locator(".wm-boites__case:not(.wm-boites__case--vide)").first();
  const arrivee = q.locator(".wm-boites__place--vide").first();
  const combien = await depart.count();
  if (combien === 0) {
    dire("un pokémon en boîte à saisir", false, "le décor n'en porte aucun");
  } else {
    //  LA CASE EST BIEN SAISISSABLE : sans `draggable`, le navigateur
    //  n'émet jamais `dragstart` et le harnais passerait au vert sur un
    //  glisser qui ne commence pas.
    dire(
      "LE POKÉMON D'UNE BOÎTE EST SAISISSABLE",
      (await depart.getAttribute("draggable")) === "true",
      String(await depart.getAttribute("draggable")),
    );

    await depart.dragTo(arrivee);
    await q.waitForTimeout(350);

    const appel = appels.find((a) => a.ou === "ranger");
    dire(
      "LE DÉPÔT APPELLE `ranger()`, VERS L'ÉQUIPE",
      appel !== undefined && appel.corps?.p?.emplacement === "equipe",
      JSON.stringify(appel?.corps ?? null),
    );

    //  ── L'ACCUSÉ ───────────────────────────────────────────────────
    //
    //  « Est-ce qu'il faut valider quelque part ou avoir une info comme
    //  quoi c'est enregistré ? » La réponse est : pas de bouton, une
    //  phrase. Elle doit nommer le pokémon — on peut en déplacer trois
    //  de suite — et dire où il est allé.
    const mot = await q.evaluate(() =>
      document.querySelector("[data-wm-boites-mot]")?.textContent?.trim() ?? ""
    );
    dire(
      "ET L'ÉCRAN DIT QUE C'EST ENREGISTRÉ, AVEC LE NOM ET LA PLACE",
      mot.length > 10 && /équipe/.test(mot) && /place \d/.test(mot),
      mot,
    );
    dire(
      "LA PHRASE S'ENTEND SANS VOLER LE FOCUS",
      (await q.evaluate(() =>
        document.querySelector("[data-wm-boites-mot]")?.getAttribute("aria-live")
      )) === "polite",
      "aria-live",
    );
  }
  await q.close();
}

{
  //  ── DÉPOSER SUR UN ONGLET RANGE DANS CETTE BOÎTE ────────────────
  //
  //  C'est le geste qui rend quinze boîtes utilisables : sans lui,
  //  ranger dans la boîte 12 demanderait d'ouvrir la 12, de revenir
  //  chercher le pokémon, et d'y retourner.
  const { q, appels } = await monter();
  await q.click('[data-wm-carnet-onglet="mes-boites"]');
  await q.waitForTimeout(250);

  const depart = q.locator(".wm-boites__place:not(.wm-boites__place--vide)").first();
  const onglet12 = q.locator('[data-wm-boites-onglet="12"]');
  await depart.dragTo(onglet12);
  await q.waitForTimeout(350);

  const appel = appels.find((a) => a.ou === "ranger");
  dire(
    "DÉPOSER SUR L'ONGLET 12 RANGE DANS LA BOÎTE 12",
    appel !== undefined && appel.corps?.p?.emplacement === "boite" &&
      appel.corps?.p?.boiteNo === 12,
    JSON.stringify(appel?.corps ?? null),
  );
  dire(
    "ET IL VA DANS UNE CASE LIBRE DE CETTE BOÎTE",
    typeof appel?.corps?.p?.position === "number" && appel.corps.p.position >= 1 &&
      appel.corps.p.position <= 30,
    String(appel?.corps?.p?.position),
  );
  await q.close();
}

{
  //  ── UN POKÉMON EN PENSION NE SE SAISIT PAS ──────────────────────
  //
  //  `ranger()` le refuserait (EN_PENSION, migration 0035), et un
  //  pokémon qu'on peut attraper mais pas déposer est pire qu'un
  //  pokémon qu'on ne peut pas attraper.
  const { q } = await monter();
  await q.click('[data-wm-carnet-onglet="mes-boites"]');
  await q.waitForTimeout(250);
  const enPension = q.locator(".wm-boites__place--pension").first();
  dire(
    "CELUI QUI EST EN PENSION NE SE GLISSE PAS",
    (await enPension.count()) > 0 &&
      (await enPension.getAttribute("draggable")) !== "true",
    String(await enPension.getAttribute("draggable")),
  );
  await q.close();
}

{
  //  ── LE CLIC N'A PAS DISPARU ─────────────────────────────────────
  //
  //  Un glisser ne marche ni au doigt sur la plupart des navigateurs
  //  mobiles, ni au clavier, et la moitié des joueurs lit le carnet sur
  //  son téléphone. Les deux chemins doivent coexister.
  const { q, appels } = await monter();
  await q.click('[data-wm-carnet-onglet="mes-boites"]');
  await q.waitForTimeout(250);
  await q.click('[data-wm-boites-onglet="2"]');
  await q.waitForTimeout(200);
  await q.locator(".wm-boites__case:not(.wm-boites__case--vide)").first().click();
  await q.waitForTimeout(150);
  await q.locator(".wm-boites__place--vide").first().click();
  await q.waitForTimeout(350);
  dire(
    "ET LE CLIC-PUIS-CLIC MARCHE TOUJOURS",
    appels.some((a) => a.ou === "ranger"),
    JSON.stringify(appels.map((a) => a.ou)),
  );
  await q.close();
}

/*  ════════════════════════════════════════════════════════════════
    LE SURNOM S'ÉCRIT (0121, 14 décembre)

    « Permet aussi l'édition du surnom. »

    CE QUE `surnom.test.ts` NE PEUT PAS DIRE : que le champ s'ouvre,
    que le compteur descend, qu'Entrée enregistre, et surtout que
    l'écran réaffiche CE QUE LA BASE A GARDÉ plutôt que la saisie. Les
    quatre sont des questions de page, pas de fonction pure.
    ════════════════════════════════════════════════════════════════ */
console.log("\n── le surnom s'écrit ──");

/** Ouvre « Mes boîtes », choisit le premier pokémon de l'équipe et
 *  déplie le champ de surnom. */
async function ouvrirLeSurnom() {
  const monte = await monter();
  const { q } = monte;
  await q.click('[data-wm-carnet-onglet="mes-boites"]');
  await q.waitForTimeout(250);
  await q.locator(".wm-boites__place:not(.wm-boites__place--vide)").first().click();
  await q.waitForTimeout(200);
  return monte;
}

{
  const { q } = await ouvrirLeSurnom();
  const bouton = q.locator(".wm-boites__renommer");
  dire(
    "LE BOUTON DE RENOMMAGE EST LÀ",
    (await bouton.count()) === 1,
    String(await bouton.count()),
  );

  await bouton.first().click();
  await q.waitForTimeout(150);
  const champ = q.locator("[data-wm-surnom]");
  dire("LE CHAMP S'OUVRE", (await champ.count()) === 1);
  //  LE CHAMP REMPLACE LE NOM, il ne s'ajoute pas sous lui.
  dire(
    "ET IL PREND LA PLACE DU NOM",
    (await q.locator(".wm-boites__detail-nom").count()) === 0,
    String(await q.locator(".wm-boites__detail-nom").count()),
  );

  //  LE COMPTEUR DESCEND PENDANT LA FRAPPE, et c'est la seule
  //  différence utile entre la borne de l'écran et celle de la base.
  await champ.fill("Lili");
  await q.waitForTimeout(100);
  dire(
    "LE COMPTEUR DESCEND AVEC LA FRAPPE",
    (await q.locator(".wm-boites__surnom-compteur").textContent())?.trim() === "26",
    (await q.locator(".wm-boites__surnom-compteur").textContent())?.trim(),
  );
  await q.close();
}

{
  const { q, appels } = await ouvrirLeSurnom();
  await q.locator(".wm-boites__renommer").first().click();
  await q.waitForTimeout(150);
  //  LE MÉNAGE SE VOIT : on tape des espaces, la base les mange, et
  //  c'est SA réponse qui doit s'afficher.
  await q.locator("[data-wm-surnom]").fill("  Lili   la   grande  ");
  await q.locator("[data-wm-surnom]").press("Enter");
  await q.waitForTimeout(400);

  const envoi = appels.find((a) => a.ou === "renommer");
  dire(
    "ENTRÉE ENVOIE À `renommer_un_pokemon`",
    envoi !== undefined,
    JSON.stringify(
      appels.map((a) => a.ou),
    ),
  );
  //  LA SAISIE BRUTE PART, pas notre version nettoyée : c'est la base
  //  qui tranche, et elle doit voir ce que le joueur a tapé.
  dire(
    "ET LA SAISIE BRUTE PART, PAS NOTRE MÉNAGE",
    envoi?.corps?.p?.surnom === "  Lili   la   grande  ",
    JSON.stringify(envoi?.corps?.p?.surnom),
  );

  const nom = (await q.locator(".wm-boites__detail-nom").first().textContent())?.trim() ?? "";
  dire(
    "LE CHAMP SE REFERME APRÈS L'ENVOI",
    (await q.locator("[data-wm-surnom]").count()) === 0,
  );
  //  LE CONTRÔLE QUI COMPTE LE PLUS DE LA SECTION.
  dire(
    "ET L'ÉCRAN AFFICHE CE QUE LA BASE A GARDÉ, PAS LA SAISIE",
    nom.includes("Lili la grande") && !nom.includes("   "),
    nom,
  );
  dire(
    "ON DIT QUE C'EST ENREGISTRÉ",
    ((await q.locator(".wm-boites__dit--fort").textContent()) ?? "").includes("Enregistré."),
    await q.locator(".wm-boites__dit--fort").textContent(),
  );
  await q.close();
}

{
  const { q, appels } = await ouvrirLeSurnom();
  await q.locator(".wm-boites__renommer").first().click();
  await q.waitForTimeout(150);
  await q.locator("[data-wm-surnom]").press("Escape");
  await q.waitForTimeout(250);
  dire("ÉCHAP REFERME SANS RIEN ÉCRIRE", (await q.locator("[data-wm-surnom]").count()) === 0);
  //  ON N'APPELLE PAS LA BASE POUR RIEN : ouvrir et refermer ne doit
  //  rien écrire. C'est le cas le plus fréquent de tous.
  dire(
    "ET AUCUN APPEL N'EST PARTI",
    !appels.some((a) => a.ou === "renommer"),
    JSON.stringify(appels.map((a) => a.ou)),
  );
  await q.close();
}

{
  const { q, appels } = await ouvrirLeSurnom();
  await q.locator(".wm-boites__renommer").first().click();
  await q.waitForTimeout(150);
  //  `maxLength` EMPÊCHE DE TAPER AU-DELÀ, mais pas de coller : on
  //  passe donc par le presse-papier du DOM pour atteindre le cas que
  //  la borne doit attraper.
  await q.evaluate(() => {
    const c = document.querySelector("[data-wm-surnom]");
    c.value = "a".repeat(35);
    c.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await q.waitForTimeout(150);
  const compteur = (await q.locator(".wm-boites__surnom-compteur").textContent())?.trim();
  dire("LE COMPTEUR DIT DE COMBIEN ON DÉPASSE", compteur === "-5", compteur);
  dire(
    "IL CHANGE DE COULEUR",
    await q.locator(".wm-boites__surnom-compteur--trop").count() === 1,
  );
  //  ET LE BOUTON NE PART PAS. La base refuserait de toute façon ;
  //  l'intérêt est de ne pas faire écrire pour rien.
  dire(
    "ET LE BOUTON D'ENREGISTREMENT EST BLOQUÉ",
    await q.locator(".wm-boites__surnom-boutons button").first().isDisabled(),
  );
  await q.locator("[data-wm-surnom]").press("Enter");
  await q.waitForTimeout(300);
  dire(
    "ENTRÉE N'ENVOIE RIEN NON PLUS",
    !appels.some((a) => a.ou === "renommer"),
    JSON.stringify(appels.map((a) => a.ou)),
  );
  await q.close();
}

{
  const { q } = await ouvrirLeSurnom();
  await q.locator(".wm-boites__renommer").first().click();
  await q.waitForTimeout(150);
  await q.locator("[data-wm-surnom]").fill("");
  await q.locator("[data-wm-surnom]").press("Enter");
  await q.waitForTimeout(400);
  //  UN POKÉMON SANS SURNOM REPREND SON NOM D'ESPÈCE. C'est
  //  `nomAffiche()` qui le fait, et c'est pour ça qu'il n'y a pas de
  //  second bouton « enlever le surnom ».
  const nom = (await q.locator(".wm-boites__detail-nom").first().textContent())?.trim() ?? "";
  dire(
    "UN CHAMP VIDE REND SON NOM D'ESPÈCE AU POKÉMON",
    nom !== "" && !nom.includes("Lili"),
    nom,
  );
  await q.close();
}

/*  ════════════════════════════════════════════════════════════════
    LA GESTION DES CAPACITÉS (0122, 15 décembre)

    « Puis la gestion des capacités » — quatre choix : oublier,
    réordonner, voir ce qui arrive plus tard, et rendre les capacités
    en attente plus visibles.

    CE QUE `capacites.test.ts` NE PEUT PAS DIRE : que le bouton d'oubli
    est gris sur la dernière, qu'un glisser réordonne vraiment, que le
    plan se charge au clic et pas avant, et que le bandeau d'attente
    est là. Les quatre sont des questions de page.
    ════════════════════════════════════════════════════════════════ */
console.log("\n── la gestion des capacités ──");

/*  Ouvre « Mes boîtes » et choisit le pokémon de l'équipe à l'indice
    donné, parmi les PLACES OCCUPÉES.

    LES INDICES SONT CEUX DU DÉCOR, relus plutôt que devinés : l'équipe
    a trois places prises sur six — 0 a ses quatre cases et une capacité
    en attente, 1 n'a aucune capacité, 2 en a deux. Le premier jet
    visait l'indice 3, qui n'existe pas : trente secondes d'attente puis
    un « Timeout » au milieu du harnais. On compte les cases pleines,
    pas les numéros de place. */
const AUX_QUATRE_CASES = 0;
const A_DEUX_CAPACITES = 2;
async function ouvrirUnPokemon(indice = 0) {
  const monte = await monter();
  const { q } = monte;
  await q.click('[data-wm-carnet-onglet="mes-boites"]');
  await q.waitForTimeout(250);
  await q.locator(".wm-boites__place:not(.wm-boites__place--vide)").nth(indice).click();
  await q.waitForTimeout(250);
  return monte;
}

{
  //  ── LE BANDEAU D'ATTENTE ───────────────────────────────────────
  //
  //  Le décor porte une capacité en attente sur le premier pokémon :
  //  le bandeau doit se voir SANS ouvrir une seule fiche, puisque
  //  c'est toute la raison de son existence.
  const { q } = await monter();
  await q.click('[data-wm-carnet-onglet="mes-boites"]');
  await q.waitForTimeout(250);
  const bandeau = q.locator("[data-wm-boites-attente]");
  dire("LE BANDEAU D'ATTENTE EST VISIBLE SANS OUVRIR DE FICHE", await bandeau.isVisible());
  dire(
    "ET IL DIT COMBIEN",
    /capacité|capacités/.test((await bandeau.textContent()) ?? ""),
    await bandeau.textContent(),
  );
  await q.close();
}

{
  //  ── OUBLIER ────────────────────────────────────────────────────
  const { q, appels } = await ouvrirUnPokemon(AUX_QUATRE_CASES);
  const oublis = q.locator(".wm-boites__attaque-oubli");
  dire(
    "CHAQUE CASE PLEINE A SON BOUTON D'OUBLI",
    (await oublis.count()) === 4,
    String(await oublis.count()),
  );
  dire("ET AUCUN N'EST GRIS QUAND IL Y EN A QUATRE", !(await oublis.first().isDisabled()));

  const avant = await q.locator(".wm-boites__attaque:not(.wm-boites__attaque--vide)").count();
  await oublis.first().click();
  await q.waitForTimeout(450);
  dire(
    "LE CLIC APPELLE `oublier_une_capacite`",
    appels.some((a) => a.ou === "oublier"),
    JSON.stringify(appels.map((a) => a.ou)),
  );
  const apres = await q.locator(".wm-boites__attaque:not(.wm-boites__attaque--vide)").count();
  dire("ET UNE CASE S'EST LIBÉRÉE", apres === avant - 1, `${avant} → ${apres}`);
  //  LA PHRASE NOMME CE QUI A ÉTÉ OUBLIÉ : « c'est fait » ne dirait
  //  pas laquelle, et on peut en oublier deux de suite.
  const mot = (await q.locator(".wm-boites__dit--fort").textContent()) ?? "";
  dire(
    "ON DIT LAQUELLE, ET QUE C'EST ENREGISTRÉ",
    /a été oubliée\. Enregistré\./.test(mot),
    mot,
  );
  await q.close();
}

{
  //  ── LA DERNIÈRE NE S'OUBLIE PAS ────────────────────────────────
  //
  //  LE CONTRÔLE QUI PROTÈGE LE COMBAT. On vide jusqu'à n'en laisser
  //  qu'une, et le dernier bouton doit alors être gris AVANT le clic.
  const { q, appels } = await ouvrirUnPokemon(A_DEUX_CAPACITES);
  //  IL EN A DEUX : un seul oubli suffit à atteindre le cas limite.
  await q.locator(".wm-boites__attaque-oubli:not([disabled])").first().click();
  await q.waitForTimeout(450);
  const restant = q.locator(".wm-boites__attaque-oubli");
  dire(
    "IL NE RESTE QU'UNE CAPACITÉ",
    (await restant.count()) === 1,
    String(await restant.count()),
  );
  dire("ET SON BOUTON D'OUBLI EST GRIS", await restant.first().isDisabled());
  dire(
    "AVEC LA RAISON ÉCRITE DESSUS",
    ((await restant.first().getAttribute("title")) ?? "").includes("sans aucune attaque"),
    await restant.first().getAttribute("title"),
  );
  const combienAvant = appels.filter((a) => a.ou === "oublier").length;
  await restant.first().click({ force: true });
  await q.waitForTimeout(350);
  dire(
    "ET LE CLIC NE PART PAS",
    appels.filter((a) => a.ou === "oublier").length === combienAvant,
    `${combienAvant} → ${appels.filter((a) => a.ou === "oublier").length}`,
  );
  await q.close();
}

{
  //  ── RÉORDONNER, AU CLIC ────────────────────────────────────────
  //
  //  LE CHEMIN SANS GLISSER, et il n'est pas secondaire : un glisser
  //  ne marche ni au doigt sur la plupart des navigateurs mobiles, ni
  //  au clavier, et la moitié des joueurs lit le carnet sur son
  //  téléphone.
  const { q, appels } = await ouvrirUnPokemon(AUX_QUATRE_CASES);
  const cases = q.locator(".wm-boites__attaque");
  const premier = (await cases.nth(0).locator(".wm-boites__attaque-nom").textContent())?.trim();
  await cases.nth(0).click();
  await q.waitForTimeout(150);
  dire(
    "LE PREMIER CLIC PREND LA CASE",
    (await q.locator(".wm-boites__attaque--prise").count()) === 1,
  );
  await cases.nth(2).click();
  await q.waitForTimeout(450);
  const envoi = appels.find((a) => a.ou === "deplacer");
  dire(
    "LE SECOND CLIC APPELLE `deplacer_une_capacite`",
    envoi !== undefined,
    JSON.stringify(appels.map((a) => a.ou)),
  );
  dire(
    "AVEC LES DEUX CASES",
    envoi?.corps?.p?.de === 1 && envoi?.corps?.p?.vers === 3,
    JSON.stringify(envoi?.corps?.p),
  );
  //  LE CONTRÔLE QUI COMPTE : la capacité est VRAIMENT en case 3, et
  //  les quatre sont toujours là. La fonction SQL supprime puis
  //  réinsère — une erreur d'ordre se verrait ici.
  const enTrois = (await cases.nth(2).locator(".wm-boites__attaque-nom").textContent())?.trim();
  dire(
    "ET ELLE A VRAIMENT CHANGÉ DE CASE",
    enTrois === premier,
    `${premier} → case 3 : ${enTrois}`,
  );
  dire(
    "SANS QU'AUCUNE NE SE PERDE",
    (await q.locator(".wm-boites__attaque:not(.wm-boites__attaque--vide)").count()) === 4,
  );
  await q.close();
}

{
  //  ── LE PLAN D'APPRENTISSAGE ────────────────────────────────────
  const { q, appels } = await ouvrirUnPokemon(AUX_QUATRE_CASES);
  //  « J'aimerais bien afficher toujours les capacités que l'on peut
  //  apprendre » (22 décembre) : plus de bouton, le plan se demande à
  //  l'ouverture de la fiche.
  await q.waitForTimeout(500);
  dire(
    "LE PLAN SE CHARGE À L'OUVERTURE DE LA FICHE, SANS BOUTON",
    appels.some((a) => a.ou === "aVenir") &&
      (await q.locator("button", { hasText: "Voir ce qu'il apprendra" }).count()) === 0,
    JSON.stringify(appels.map((a) => a.ou)),
  );

  const lignes = q.locator(".wm-boites__plan-ligne");
  dire("LES QUATRE LIGNES SONT LÀ", (await lignes.count()) === 4, String(await lignes.count()));
  //  C'EST L'ACTION QUI ORDONNE, PAS LE NIVEAU : en attente, puis
  //  apprenable, puis à venir, puis connue. Un tri par niveau seul
  //  mettrait l'apprenable de niveau 3 au milieu du connu.
  const ordre = await lignes.evaluateAll((ns) => ns.map((n) => n.dataset.wmEtat));
  dire(
    "ET L'ORDRE EST CELUI DE L'ACTION",
    JSON.stringify(ordre) === JSON.stringify(["en_attente", "apprenable", "a_venir", "connue"]),
    JSON.stringify(ordre),
  );
  //  CE QU'IL SAIT DÉJÀ S'EFFACE : la liste répond à « que puis-je
  //  faire », pas à « qu'ai-je déjà ».
  const opacite = await lignes.last().evaluate((n) => getComputedStyle(n).opacity);
  dire("CE QUI EST DÉJÀ CONNU RECULE", Number(opacite) < 0.6, opacite);

  //  « APPRENABLE » EST UN BOUTON (0151, 23 décembre). Quatre cases
  //  prises : le premier clic ouvre le choix, il n'écrit rien.
  const apprendre = q.locator(".wm-boites__plan-apprendre");
  dire("UNE SEULE LIGNE A SON BOUTON « APPRENDRE »", (await apprendre.count()) === 1);
  await apprendre.click();
  dire(
    "QUATRE CASES PRISES : LE CLIC DEMANDE LAQUELLE REMPLACER",
    (await q.locator(".wm-boites__plan-choix button").count()) === 4 &&
      !appels.some((a) => a.ou === "apprendre_une_capacite"),
  );
  if (process.env.WM_PHOTO_PLAN) {
    await q.locator(".wm-boites__plan-capacites").screenshot({
      path: process.env.WM_PHOTO_PLAN,
    });
  }
  await apprendre.click();
  dire("ET « ANNULER » REFERME", (await q.locator(".wm-boites__plan-choix").count()) === 0);

  //  UNE FOIS PAR POKÉMON : repeindre la fiche ne redemande rien.
  await q.locator(".wm-boites__attaque:not(.wm-boites__attaque--vide)").first().click();
  await q.waitForTimeout(300);
  dire(
    "ET UNE SEULE FOIS PAR POKÉMON, MÊME QUAND LA FICHE SE REPEINT",
    appels.filter((a) => a.ou === "aVenir").length === 1,
    String(appels.filter((a) => a.ou === "aVenir").length),
  );
  await q.close();
}

{
  //  ── CE QUE LE CARNET COMPTE (0166) ─────────────────────────────
  const { q, usages } = await monter();
  await q.waitForTimeout(500);
  const partir = async () => {
    const avant = usages.length;
    await q.evaluate(() => dispatchEvent(new Event("pagehide")));
    await q.waitForTimeout(250);
    return usages.slice(avant).flatMap((x) => x.corps.p.entrees);
  };
  await q.evaluate(() => {
    const corps = document.getElementById("wm-carnet-corps");
    const ajoute = (attribut, mot, grise) => {
      const b = document.createElement("button");
      b.type = "button";
      b.setAttribute(attribut, "identifiant-secret");
      b.textContent = mot;
      b.disabled = grise;
      corps.prepend(b);
    };
    ajoute("data-wm-essai-mort", "Retirer Mon RP avec Xaden", false);
    ajoute("data-wm-essai-grise", "Impossible", true);
  });
  await q.click("[data-wm-essai-mort]");
  await q.waitForTimeout(1200);
  await q.click("[data-wm-essai-grise]", { force: true });
  await q.click('[data-wm-carnet-onglet="mon-sac"]');
  await q.waitForTimeout(1200);
  await q.click("[data-wm-carnet-replier]");
  await q.waitForTimeout(1200);
  await q.evaluate(async () => {
    const { url } = await (await fetch(
      "https://by-teenspirit.github.io/wild-mystery/data/supabase.json",
    )).json();
    await fetch(`${url}/rest/v1/rpc/une_fonction_absente`, { method: "POST", body: "{}" })
      .catch(() => {});
  });
  await q.waitForTimeout(200);
  const vus = await partir();
  const a = (onglet, quoi, cle) =>
    vus.find((e) => e.onglet === onglet && e.quoi === quoi && cle.test(e.cle));
  dire(
    "UNE VISITE, SON VERDICT ET SA DURÉE",
    a("porte", "visite", /^ouvert$/)?.n === 1 && a("porte", "visite", /^ouvert$/).somme > 0,
    JSON.stringify(vus),
  );
  dire(
    "UN BOUTON QUI NE FAIT RIEN SE VOIT, UN BOUTON GRISÉ AUSSI",
    a("mon-jeu", "sans-effet", /^wm-essai-mort$/)?.n === 1 &&
      a("mon-jeu", "grise", /^wm-essai-grise$/)?.n === 1,
  );
  dire(
    "ET UN BOUTON QUI MARCHE N'EST PAS ACCUSÉ",
    a("mon-sac", "geste", /^wm-carnet-replier$/)?.n === 1 &&
      a("mon-sac", "sans-effet", /./) === undefined,
  );
  dire(
    "LES ONGLETS ET LEUR TEMPS",
    a("mon-sac", "ouvert", /./)?.n === 1 && a("mon-sac", "temps", /./)?.somme >= 2 &&
      a("mon-jeu", "bref", /./)?.n === 1,
  );
  dire(
    "UN REFUS DE LA BASE DIT LEQUEL",
    a("mon-sac", "refus", /^une_fonction_absente:/)?.n === 1,
    JSON.stringify(vus.filter((e) => e.quoi === "refus")),
  );
  //  LE STAFF LIT CES NOMS EN FRANÇAIS (`usage-lecture.ts`) : un bouton
  //  ajouté au carnet doit y recevoir le sien.
  const sansNom = new Set();
  for (
    const clef of [
      "mes-medailles",
      "mon-jeu",
      "mes-rp",
      "ecrire",
      "mes-liens",
      "mes-boites",
      "mon-sac",
      "mon-pokedex",
    ]
  ) {
    await q.evaluate((c) => (location.hash = c), clef);
    await q.waitForTimeout(150);
    const boutons = await q.evaluate(() =>
      [...document.querySelectorAll("button, a[href], summary, select")]
        .filter((e) => e.closest("[data-wm-usage]") === null).map((e) => [
          e.getAttributeNames(),
          [...e.classList],
          e.tagName,
        ])
    );
    for (const [attributs, classes, balise] of boutons) {
      const nom = nomDuGeste(attributs, classes, balise);
      if (gesteConnu(nom) === null && !nom.startsWith("wm-essai-")) sansNom.add(nom);
    }
  }
  dire(
    "CHAQUE BOUTON DU CARNET A SON NOM POUR LE STAFF",
    sansNom.size === 0,
    `à nommer dans GESTES, src/navigateur/usage-lecture.ts : ${[...sansNom].join(", ")}`,
  );
  const parti = JSON.stringify(usages.map((x) => x.corps));
  dire(
    "NI NOM, NI TEXTE, NI IDENTIFIANT DANS CE QUI PART",
    !/Xaden|Eliott|Vanner|secret|joueur|forumUserId|@[a-z]+\./i.test(parti) &&
      usages.every((x) => /^(appareil,entrees)$/.test(Object.keys(x.corps.p).join())),
    parti.slice(0, 300),
  );
  const pied = q.locator("[data-wm-usage]");
  dire(
    "LE CARNET LE DIT EN BAS DE PAGE",
    /compte les clics.*Ni ton nom, ni tes textes/.test(await pied.innerText()),
    await pied.innerText(),
  );
  await q.click("[data-wm-carnet-replier]");
  await pied.locator("button").click();
  await q.click("[data-wm-carnet-replier]");
  dire(
    "« NE PLUS COMPTER » ARRÊTE TOUT, ET JETTE CE QUI ATTENDAIT",
    (await partir()).length === 0 && /ne compte rien/.test(await pied.innerText()),
  );
  await q.reload();
  await q.waitForTimeout(600);
  dire(
    "ET LE CHOIX TIENT AU RECHARGEMENT",
    (await partir()).length === 0 && /ne compte rien/.test(await pied.innerText()),
  );
  await q.close();
}

console.log("\n── mes médailles ──");
{
  const { q } = await monter();
  await q.click('[data-wm-carnet-onglet="mes-medailles"]');
  await q.waitForTimeout(400);
  const vu = await q.evaluate(() => ({
    score: document.querySelector(".wm-med__score b")?.textContent ?? "",
    proches: [...document.querySelectorAll(".wm-med__proche-nom b")].map((e) => e.textContent),
    suites: [...document.querySelectorAll("[data-wm-med-suite]")].map((e) =>
      e.getAttribute("data-wm-med-suite")
    ),
    lieux: [...document.querySelectorAll(".wm-med__lieu--vu")].map((e) => e.textContent),
    prochaine: document.querySelector(
      '[data-wm-med-suite="collection"] .wm-med__palier--prochaine',
    )?.getAttribute("aria-label"),
    //  TOUT Y EST : les paliers, les médailles sœurs, les étapes du
    //  voyage, et les autres.
    combien: document.querySelectorAll(
      "[data-wm-medaille], .wm-med__etape, .wm-med__ligne, .wm-med__ame",
    ).length,
    types: [...document.querySelectorAll(".wm-med__famille--types img")]
      .filter((i) => /img\/types\/[a-z]+\.png$/.test(i.src)).length,
  }));
  dire(
    "LES 110 MÉDAILLES SONT LÀ, chacune une fois",
    vu.combien === 110 && vu.score === "9 / 110" && vu.types === 16,
    JSON.stringify(vu),
  );
  dire(
    "les trois plus proches en tête, et chaque suite montre la prochaine",
    vu.proches.length === 3 && vu.proches[0] === "Premières rencontres" &&
      vu.prochaine === "Dresseur confirmé : 11 sur 25" &&
      vu.lieux.join() === "Steppes Arides, visité,Canyon Lekro, visité,Phenacit, visité",
    JSON.stringify(vu),
  );
  await q.click('[data-wm-medaille="dresseur-confirme"]');
  const fiche = await q.evaluate(() => ({
    mot: document.querySelector(".wm-med__fiche")?.textContent ?? "",
    aDroite: document.querySelector(".wm-med__cote .wm-med__fiche") !== null,
    presse: document.querySelectorAll('[data-wm-medaille][aria-pressed="true"]').length,
  }));
  dire(
    "TOUCHER UNE MÉDAILLE DIT CE QU'ELLE DEMANDE ET RAPPORTE, à droite",
    /Attraper 25 espèces différentes/.test(fiche.mot) && /₽/.test(fiche.mot) &&
      fiche.aDroite && fiche.presse === 1,
    JSON.stringify(fiche),
  );
  const filtre = async (clef) => {
    await q.click(`[data-wm-med-filtre="${clef}"]`);
    return await q.evaluate(() => ({
      lignes: document.querySelectorAll(".wm-med__corps .wm-med__ligne").length,
      suites: [...document.querySelectorAll("[data-wm-med-suite]")].map((e) =>
        e.getAttribute("data-wm-med-suite")
      ).join(),
    }));
  };
  const eues = await filtre("obtenues");
  const forum = await filtre("forum");
  dire(
    "les filtres : les neuf obtenues, puis la seule suite du forum",
    eues.lignes === 9 && forum.suites === "messages" && forum.lignes === 0,
    JSON.stringify({ eues, forum }),
  );
  await filtre("toutes");
  if (Deno.args.includes("--voir")) {
    for (
      const [nom, l, sombre] of [["bureau", 1440, 0], ["tel", 390, 0], ["sombre", 1440, 1], [
        "tel-sombre",
        390,
        1,
      ]]
    ) {
      await q.setViewportSize({ width: l, height: 1000 });
      await q.evaluate(
        (o) => document.documentElement.classList.toggle("wm-sombre", !!o),
        sombre,
      );
      for (const o of ["mon-jeu", "mes-medailles"]) {
        await q.evaluate(
          (c) => document.querySelector(`[data-wm-carnet-onglet="${c}"]`).click(),
          o,
        );
        await q.waitForTimeout(250);
        await q.screenshot({ path: `/tmp/voir-${o}-${nom}.png`, fullPage: true });
      }
    }
    await q.evaluate(() => document.documentElement.classList.remove("wm-sombre"));
  }
  await q.setViewportSize({ width: 390, height: 900 });
  for (const onglet of ["mon-jeu", "mes-medailles"]) {
    await q.evaluate(
      (c) => document.querySelector(`[data-wm-carnet-onglet="${c}"]`).click(),
      onglet,
    );
    await q.waitForTimeout(150);
    const large = await q.evaluate((c) => {
      const page = document.querySelector(`[data-wm-carnet-page="${c}"]`);
      const bord = document.documentElement.clientWidth;
      return [...page.querySelectorAll("*")].filter((e) =>
        e.closest(".wm-med__filtres") === null && !e.closest(".wm-tuto, [hidden]") &&
        e.getBoundingClientRect().width > 0 && e.getBoundingClientRect().right > bord + 1
      ).map((e) => e.className).slice(0, 5);
    }, onglet);
    dire(
      `AU TÉLÉPHONE, « ${onglet} » NE DÉBORDE PAS`,
      large.length === 0,
      JSON.stringify(large),
    );
  }
  await q.click('[data-wm-medaille="grand-collectionneur"]');
  dire(
    "et la fiche s'ouvre sous sa suite, pas en bas de la page",
    await q.locator('[data-wm-med-suite="collection"] .wm-med__fiche').count() === 1,
  );
  await q.close();
}
{
  //  ── LES DEUX COLONNES DU DASHBOARD FINISSENT ENSEMBLE ───────────
  //
  //  « fais en sorte que les 2 colonnes soient à peu près de la même
  //  longueur » — 27 décembre. Dans les deux cas : avec le bloc du
  //  palier, et sans (palier 3).
  for (const avec of [true, false]) {
    const { q } = await monter(
      avec ? {} : { avancement: { ...AVANCEMENT, palier: null } },
    );
    await q.setViewportSize({ width: 1280, height: 1000 });
    await q.waitForSelector(".wm-moncoin--carnet");
    await q.waitForTimeout(500);
    const vu = await q.evaluate(() => {
      const b = (e) => e.getBoundingClientRect();
      //  LE BAS DU DERNIER BLOC VISIBLE, et le contenu : une colonne
      //  étirée sur du vide ne compte pas comme pleine.
      const [g, d] = [...document.querySelectorAll(".wm-dash__colonne")].map((c) => {
        const l = [...c.children].filter((e) => b(e).height > 0);
        const f = l[l.length - 1];
        const fin = Math.max(...[...f.children].map((e) => b(e).bottom));
        return { bas: Math.round(b(f).bottom), vide: Math.round(b(f).bottom - fin) };
      });
      const s = document.querySelector("[data-wm-dash-stats]");
      return { g, d, stats: s.parentElement.className, large: Math.round(b(s).width) };
    });
    dire(
      `LES DEUX COLONNES FINISSENT ENSEMBLE, ${avec ? "avec" : "sans"} le palier`,
      Math.abs(vu.g.bas - vu.d.bas) <= 2 && vu.g.vide <= 140 && vu.d.vide <= 60 &&
        vu.stats === (avec ? "wm-dash__grille" : "wm-dash__colonne"),
      JSON.stringify(vu),
    );
    if (process.env.PHOTO_DASH) {
      await q.locator('[data-wm-carnet-page="mon-jeu"]')
        .screenshot({ path: `/tmp/dash-${avec ? "avec" : "sans"}.png` });
    }
    await q.close();
  }
}
{
  //  ── LES CASES DU POKÉDEX RESPIRENT (27 décembre) ────────────────
  //
  //  « les pokémons sont trop collés en haut. L'écart entre le numéro et
  //  le nom est trop élevé », « il manque un espace avec le bloc "la
  //  région de Rhode" ». Les cases du sac et celles du Pokédex portent le
  //  même nom de classe : le nom y prenait la hauteur de deux lignes, et
  //  poussait le sprite hors de sa place.
  const { q } = await monter();
  await q.click('[data-wm-carnet-onglet="mon-pokedex"]');
  await q.click('[data-wm-filtre="croise"]');
  await q.waitForSelector(".wm-carnet__case:not(.wm-carnet__case--inconnu)");
  for (const largeur of [1280, 390]) {
    await q.setViewportSize({ width: largeur, height: 1000 });
    const vu = await q.evaluate(() => {
      const cases = [...document.querySelectorAll(".wm-carnet__case")];
      const nommee = cases.find((c) =>
        c.querySelector(".wm-carnet__case-nom").textContent !== ""
      );
      const b = (e) => e.getBoundingClientRect();
      const texte = (e) => {
        const r = document.createRange();
        r.selectNodeContents(e);
        return r.getBoundingClientRect();
      };
      const dex = document.querySelector(".wm-carnet__dex");
      return {
        haut: Math.round(
          b(nommee.querySelector(".wm-carnet__case-sprite")).top - b(nommee).top,
        ),
        bas: Math.round(
          b(nommee).bottom - texte(nommee.querySelector(".wm-carnet__case-nom")).bottom,
        ),
        entre: Math.round(
          texte(nommee.querySelector(".wm-carnet__case-nom")).top -
            texte(nommee.querySelector(".wm-carnet__case-no")).bottom,
        ),
        depasse: cases.filter((c) => {
          const nom = c.querySelector(".wm-carnet__case-nom");
          return c.scrollHeight > c.clientHeight + 1 || nom.scrollHeight > nom.clientHeight + 1;
        }).length,
        rhode: Math.round(b(dex.nextElementSibling).top - b(dex).bottom),
      };
    });
    dire(
      `POKÉDEX À ${largeur} px : le sprite est décollé, le nom suit le numéro, Rhode est à part`,
      vu.haut >= 8 && vu.bas >= 8 && vu.entre >= 0 && vu.entre <= 5 && vu.depasse === 0 &&
        vu.rhode >= 16,
      JSON.stringify(vu),
    );
    if (process.env.PHOTO_DEX) {
      await q.evaluate(() => {
        for (const i of document.querySelectorAll(".wm-carnet__case img")) {
          const c = document.createElement("canvas");
          c.width = c.height = 96;
          const x = c.getContext("2d");
          x.fillStyle = "#4a8";
          x.arc(48, 52, 30, 0, 7);
          x.fill();
          i.src = c.toDataURL();
        }
      });
      await q.waitForTimeout(200);
      await q.locator('[data-wm-carnet-page="mon-pokedex"]')
        .screenshot({ path: `/tmp/dex-${process.env.PHOTO_DEX}-${largeur}.png` });
    }
  }
  await q.close();
}
{
  //  ── CE QU'IL RESTE AVANT LE PALIER SUIVANT (0185) ───────────────
  const { q } = await monter();
  await q.waitForSelector("[data-wm-dash-objectif]");
  const lire = () =>
    q.evaluate(() => {
      const b = document.querySelector("[data-wm-dash-palier]");
      const cadre = b.getBoundingClientRect();
      return {
        titre: b.querySelector("h2").textContent,
        compte: b.querySelector(".wm-dash__entete p").textContent,
        lignes: [...b.querySelectorAll("[data-wm-dash-objectif]")].map((l) => [
          l.dataset.wmDashObjectif,
          l.querySelector("b").textContent,
          l.querySelector(".wm-dash__jauge i")?.style.width ?? null,
        ]),
        deborde: [...b.querySelectorAll("*")].some((e) =>
          e.getBoundingClientRect().right > cadre.right + 1
        ),
      };
    });
  const vu = await lire();
  const de = (clef) => vu.lignes.find((l) => l[0] === clef);
  dire(
    "LE DASHBOARD DIT CE QU'IL RESTE AVANT LE PALIER 2, dix objectifs",
    vu.titre === "Vers le palier 2" && vu.compte === "3 sur 10" && vu.lignes.length === 10,
    JSON.stringify(vu),
  );
  dire(
    "   et chacun où il en est : une jauge, « fait », ou « à faire »",
    de("c2-reponses")[1] === "9 / 15" && de("c2-reponses")[2] === "60%" &&
      de("c2-especes")[1] === "fait" && de("c2-especes")[2] === null &&
      de("mission-2-2")[1] === "à faire",
    JSON.stringify(vu.lignes),
  );
  if (process.env.PHOTO_PALIER) {
    await q.locator("[data-wm-dash-palier]").screenshot({ path: "/tmp/palier-bureau.png" });
  }
  await q.setViewportSize({ width: 390, height: 900 });
  dire("   et le bloc tient au téléphone", !(await lire()).deborde);
  if (process.env.PHOTO_PALIER) {
    await q.locator("[data-wm-dash-palier]").screenshot({ path: "/tmp/palier-tel.png" });
  }
  await q.close();
}
{
  //  TANT QUE LA 0179 N'EST PAS POSÉE : le Dashboard tient, et l'onglet
  //  dit pourquoi il est vide.
  const { q } = await monter({ avancement: null });
  await q.waitForTimeout(400);
  const vu = await q.evaluate(() => ({
    equipe: document.querySelectorAll(".wm-dash__pkmn").length,
    stats: document.querySelector("[data-wm-dash-stats]")?.hidden,
    dit: document.querySelector('[data-wm-carnet-page="mes-medailles"] [role="status"]')
      ?.textContent ?? "",
  }));
  dire(
    "SANS L'AVANCEMENT, LE DASHBOARD TIENT ET L'ONGLET LE DIT",
    vu.equipe === 6 && vu.stats === true && /n'ont pas pu être lues/.test(vu.dit),
    JSON.stringify(vu),
  );
  await q.close();
}

{
  //  ── MON COIN, DANS LE DASHBOARD (0160) ─────────────────────────
  const { q, appels } = await monter();
  await q.waitForTimeout(500);
  const coin = q.locator(".wm-moncoin--carnet");
  dire(
    "MON COIN EST DANS LE DASHBOARD, SOUS LA PROCHAINE ARÈNE, OUVERT",
    (await coin.locator(".wm-moncoin__un").count()) === 1 &&
      await coin.locator("textarea").isVisible() &&
      await q.evaluate(() =>
        document.querySelector("[data-wm-dash-defi]").nextElementSibling.classList
          .contains("wm-moncoin")
      ),
  );
  await coin.locator("text=Modifier").click();
  await coin.locator(".wm-moncoin__entree").first().fill("Renommé");
  await coin.locator(".wm-moncoin__bouton--plein").first().click();
  await q.waitForTimeout(200);
  dire(
    "ON Y RENOMME UN FAVORI",
    appels.find((a) => a.ou === "coin_garder")?.corps.p?.id === "f1" &&
      /Renommé/.test(await coin.innerText()),
  );
  //  ON Y AJOUTE N'IMPORTE QUELLE ADRESSE : c'est le seul endroit depuis
  //  que la bande de l'accueil est partie (25 décembre).
  const envoyes = () => appels.filter((a) => a.ou === "coin_garder").length;
  const deja = envoyes();
  await coin.locator(".wm-moncoin__ajouter").click();
  await coin.locator(".wm-moncoin__entree").nth(0).fill("Piège");
  await coin.locator(".wm-moncoin__entree").nth(1).fill("javascript:alert(1)");
  await coin.locator(".wm-moncoin__bouton--plein").click();
  dire(
    "UNE ADRESSE PIÉGÉE EST REFUSÉE, ET ON LE DIT",
    (await coin.locator(".wm-moncoin__souci").innerText()).length > 10 &&
      envoyes() === deja,
  );
  await coin.locator(".wm-moncoin__entree").nth(1).fill(
    `${new URL(q.url()).origin}/t9-guide?sid=abc`,
  );
  await coin.locator(".wm-moncoin__bouton--plein").click();
  await q.waitForTimeout(200);
  dire(
    "UN FAVORI PART SANS LE JETON DE SESSION",
    appels.findLast((a) => a.ou === "coin_garder")?.corps.p?.adresse === "/t9-guide",
    JSON.stringify(appels.findLast((a) => a.ou === "coin_garder")?.corps),
  );
  await q.close();
}

{
  //  ── APPRENDRE DEPUIS LE PLAN (0151) ────────────────────────────
  //  Une case libre : un clic, et elle s'y pose. Ce pokémon tient ses
  //  cases 1 et 3 : la première libre est la 2.
  const { q, appels } = await ouvrirUnPokemon(A_DEUX_CAPACITES);
  await q.waitForTimeout(500);
  await q.locator(".wm-boites__plan-apprendre").click();
  await q.waitForTimeout(500);
  const parti = appels.find((a) => a.ou === "apprendre_une_capacite")?.corps.p;
  dire(
    "UNE CASE LIBRE : « APPRENDRE » Y POSE L'ATTAQUE",
    parti?.capaciteId === 803 && parti?.position === 2,
    JSON.stringify(parti),
  );
  dire(
    "ET LE PLAN EST REDEMANDÉ APRÈS",
    appels.filter((a) => a.ou === "aVenir").length === 2,
    String(appels.filter((a) => a.ou === "aVenir").length),
  );
  await q.close();
  const autre = await ouvrirUnPokemon(AUX_QUATRE_CASES);
  await autre.q.waitForTimeout(500);
  await autre.q.locator(".wm-boites__plan-apprendre").click();
  await autre.q.locator(".wm-boites__plan-choix button").nth(1).click();
  await autre.q.waitForTimeout(500);
  dire(
    "ET REMPLACER VISE LA CASE NOMMÉE",
    autre.appels.find((a) => a.ou === "apprendre_une_capacite")?.corps.p?.position === 2,
  );
  await autre.q.close();
}

{
  /*  ── L'ENCART « TON SAC ET TES AUTRES SUJETS » (23 décembre) ─────

      « comment va-t-on gérer la gestion du sac à travers les divers
      sujets ouverts par le joueur ? » Rien n'est réservé ; sous le
      bilan d'un sujet, le joueur voit ce que ses AUTRES sujets ouverts
      engagent des objets utilisés ici, et ce qui manquera.

      Ici parce qu'il parle du même sac que « Mon sac ». Le vrai module,
      monté par le harnais sur une page de sujet ; seules la réponse de
      la base et les noms d'objets sont posés à la main.  */
  const SUJET = 1040;
  const REPONSE = {
    objets: [
      //  Engagée ici et ailleurs, et il en manquera : en tête.
      {
        objetId: 4,
        enSac: 1,
        engage: 3,
        sujets: [
          { sujetId: SUJET, quantite: 1, titre: "Au sommet du Mont", zone: "Mont Bataille" },
          { sujetId: 1052, quantite: 2, titre: "", zone: "Forêt d'Émeraude" },
        ],
      },
      //  Engagée ici seulement, et il y en a assez : elle ne sort pas.
      {
        objetId: 17,
        enSac: 5,
        engage: 1,
        sujets: [
          { sujetId: SUJET, quantite: 1, titre: "Au sommet du Mont", zone: "Mont Bataille" },
        ],
      },
      //  Engagée ici et ailleurs, juste assez : elle sort, sans alerte.
      {
        objetId: 30,
        enSac: 2,
        engage: 2,
        sujets: [
          { sujetId: SUJET, quantite: 1, titre: "Au sommet du Mont", zone: "Mont Bataille" },
          { sujetId: 1060, quantite: 1, titre: "", zone: "" },
        ],
      },
      //  Pas engagée ici : rien à dire dans CE sujet.
      {
        objetId: 50,
        enSac: 0,
        engage: 4,
        sujets: [
          { sujetId: 1052, quantite: 4, titre: "", zone: "Forêt d'Émeraude" },
        ],
      },
    ],
  };
  const NOMS = { 4: "Hyper Ball", 17: "Potion", 30: "Baie Oran", 50: "Super Ball" };
  const PAGE = `<!doctype html><html lang="fr"><head><meta charset="utf-8">
<style>${readFileSync(R + "panneau-admin/jetons.css", "utf8")}</style>
<style>${readFileSync(R + "css/wild-mystery.css", "utf8")}</style></head>
<body id="modernbb"><div id="page-body" style="max-width:760px;padding:20px">
<section class="wm-bilan"><div class="wm-bilan__cadre">Le bilan du sujet</div></section>
<div class="post"><p>Le premier message.</p></div></div></body></html>`;
  const q = await nav.newPage({ viewport: { width: 1000, height: 800 } });
  await q.setContent(PAGE);
  await q.addScriptTag({ content: readFileSync(R + "js/harnais-sommaire.js", "utf8") });

  const pose = await q.evaluate(
    ([s, r, n]) => globalThis.wmPoserLesEngagements(s, r, n),
    [SUJET, REPONSE, NOMS],
  );
  /** Le contraste WCAG du texte d'un élément sur le fond de l'encart. */
  const lire = () =>
    q.evaluate(() => {
      const lum = (c) => {
        const [r, g, b] = (c.match(/[\d.]+/g) ?? ["0", "0", "0"]).slice(0, 3).map(Number).map(
          (v) => {
            const x = v / 255;
            return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
          },
        );
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      const ratio = (a, b) => {
        const [h, l] = [lum(a), lum(b)].sort((x, y) => y - x);
        return Math.round(((h + 0.05) / (l + 0.05)) * 100) / 100;
      };
      const e = document.querySelector(".wm-engagements");
      const fond = e === null ? "" : getComputedStyle(e).backgroundColor;
      const de = (sel) => {
        const x = e?.querySelector(sel);
        return x === null || x === undefined ? 0 : ratio(getComputedStyle(x).color, fond);
      };
      return {
        nombre: document.querySelectorAll(".wm-engagements").length,
        apresLeBilan: e?.previousElementSibling?.classList.contains("wm-bilan") ?? false,
        nom: e === null
          ? ""
          : document.getElementById(e.getAttribute("aria-labelledby") ?? "")?.textContent ?? "",
        balise: e?.tagName.toLowerCase() ?? "",
        manque: e?.classList.contains("wm-engagements--manque") ?? false,
        lignes: [...(e?.querySelectorAll(".wm-engagements__ligne") ?? [])].map((l) => ({
          texte: l.textContent.replace(/\s+/g, " ").trim(),
          manque: l.classList.contains("wm-engagements__ligne--manque"),
        })),
        liens: [...(e?.querySelectorAll("a") ?? [])].map((a) =>
          `${a.textContent}→${a.getAttribute("href")}`
        ),
        regle: e?.querySelector(".wm-engagements__regle")?.textContent ?? "",
        contrastes: {
          ligne: de(".wm-engagements__ligne:not(.wm-engagements__ligne--manque)"),
          manque: de(".wm-engagements__ligne--manque"),
          lien: de("a"),
          regle: de(".wm-engagements__regle"),
        },
        filetGauche: e === null
          ? ""
          : getComputedStyle(e).borderLeftColor === getComputedStyle(e).borderTopColor,
      };
    });
  const vu = await lire();
  dire(
    "L'ENCART SE POSE SOUS LE BILAN, nommé, une fois",
    pose && vu.nombre === 1 && vu.apresLeBilan && vu.balise === "aside" &&
      vu.nom === "Ton sac et tes autres sujets",
    JSON.stringify(vu),
  );
  dire(
    "IL NE DIT QUE CE QUI EST ENGAGÉ AILLEURS OU MANQUERA, le manque en tête",
    vu.lignes.length === 2 &&
      vu.lignes[0].texte.startsWith(
        "Hyper Ball : 1 ici · Forêt d'Émeraude ×2 ailleurs · 1 dans ton sac. Il en manquera 2 :",
      ) &&
      vu.lignes[0].manque &&
      vu.lignes[1].texte.startsWith(
        "Baie Oran : 1 ici · sujet n° 1060 ×1 ailleurs · 2 dans ton sac.",
      ) &&
      !vu.lignes[1].manque && vu.manque,
    JSON.stringify(vu.lignes),
  );
  dire(
    "LES AUTRES SUJETS SONT DES LIENS, et la règle est dite une fois",
    vu.liens.join(" ") === "Forêt d'Émeraude→/t1052- sujet n° 1060→/t1060-" &&
      vu.regle.startsWith("Rien n'est réservé"),
    JSON.stringify({ liens: vu.liens, regle: vu.regle }),
  );
  dire(
    "LE TEXTE DE L'ENCART SE LIT EN CLAIR (≥ 4,5:1), l'alerte comprise, sans filet à gauche seul",
    Object.values(vu.contrastes).every((c) => c >= 4.5) && vu.filetGauche === true,
    JSON.stringify(vu.contrastes),
  );
  await q.evaluate(() => {
    document.documentElement.classList.add("wm-sombre");
    document.body.classList.add("wm-sombre");
  });
  const sombre = await lire();
  dire(
    "ET EN SOMBRE",
    Object.values(sombre.contrastes).every((c) => c >= 4.5),
    JSON.stringify(sombre.contrastes),
  );

  //  APPELÉ DEUX FOIS (le bilan se repose), TOUJOURS UN SEUL ENCART.
  await q.evaluate(([s, r, n]) => globalThis.wmPoserLesEngagements(s, r, n), [
    SUJET,
    REPONSE,
    NOMS,
  ]);
  dire("appelé deux fois, un seul encart", (await lire()).nombre === 1);

  //  IL SE TAIT QUAND IL N'A RIEN À DIRE : rien d'engagé ailleurs ni de
  //  manquant ici, pas de laissez-passer (`undefined`), compte inconnu
  //  (`null`), ou pas de bilan sur la page.
  const silences = [];
  for (
    const [nom, sujet, reponse] of [
      ["rien d'engagé ailleurs", SUJET, { objets: [REPONSE.objets[1]] }],
      ["un sujet qui n'engage rien", 7777, REPONSE],
      ["pas de laissez-passer", SUJET, undefined],
      ["compte inconnu", SUJET, null],
    ]
  ) {
    await q.evaluate(() => document.querySelector(".wm-engagements")?.remove());
    const p2 = await q.evaluate(([s, r, n]) => globalThis.wmPoserLesEngagements(s, r, n), [
      sujet,
      reponse ?? null,
      NOMS,
    ]);
    silences.push(`${nom}:${p2 || (await lire()).nombre !== 0 ? "PARLE" : "se tait"}`);
  }
  await q.evaluate(() => document.querySelector(".wm-bilan")?.remove());
  const sansBilan = await q.evaluate(([s, r, n]) => globalThis.wmPoserLesEngagements(s, r, n), [
    SUJET,
    REPONSE,
    NOMS,
  ]);
  silences.push(`sans bilan:${sansBilan ? "PARLE" : "se tait"}`);
  dire(
    "IL SE TAIT QUAND IL N'A RIEN À DIRE",
    silences.every((x) => x.endsWith("se tait")),
    silences.join(" · "),
  );
  await q.close();
}

if (Deno.args.includes("--photo")) {
  //  CE QUE LE HARNAIS NE PEUT QUE MESURER, on le regarde : un bouton
  //  d'oubli bien placé dans le DOM peut quand même écraser le nom de
  //  l'attaque, et une liste bien triée peut être illisible.
  const { q } = await ouvrirUnPokemon(AUX_QUATRE_CASES);
  await q.waitForTimeout(500);
  for (const theme of ["clair", "sombre"]) {
    await q.evaluate((t) => document.body.classList.toggle("wm-sombre", t === "sombre"), theme);
    await q.waitForTimeout(120);
    const panneau = q.locator("[data-wm-boites-detail]");
    await panneau.screenshot({ path: `${R}apercu-capacites-${theme}.png` });
    console.log(`photo : apercu-capacites-${theme}.png`);
  }
  await q.close();
}

await nav.close();
console.log(soucis.length === 0 ? "\nTOUT PASSE." : `\n${soucis.length} DÉFAUT(S).`);
for (const s of soucis) console.log("  · " + s);
//  LE VERDICT EST ICI, ET NULLE PART AILLEURS. Voir le commentaire du
//  milieu de fichier : tant qu'il vivait là-haut, un défaut d'en bas
//  passait pour un succès.
if (soucis.length > 0) Deno.exit(1);
