// ════════════════════════════════════════════════════════════════════
//  Les harnais mesurent la police des joueurs — pas celle de la machine.
//
//  ── CE QUI S'EST PASSÉ ──────────────────────────────────────────────
//
//  Passage 80 du CI, harnais des arènes, quatre défauts :
//
//      DÉFAUT les 49 doubles types de l'annexe tiennent sur UNE ligne
//      DÉFAUT et la paire la plus large garde au moins 3 px de marge
//             — {"pkmn":"Ténéfix","paire":"tenebres+spectre","marge":-7}
//      DÉFAUT les 3 barres d'onglets tiennent chacune sur une ligne
//      DÉFAUT avec au moins 10 px de marge sur la plus chargée
//             — {"premier":"Arène Eau","combien":7,"marge":-41}
//
//  Chez moi, tout passait. J'ai forcé DejaVu Sans sur la même page et
//  j'ai obtenu −7 et −41 : les mêmes chiffres, au pixel.
//
//  ── POURQUOI ────────────────────────────────────────────────────────
//
//  Chaque harnais pose `p.route("**/*")` et renvoie 404 à tout ce
//  qu'il ne reconnaît pas. Google Fonts en fait partie. **Nunito Sans
//  n'a donc JAMAIS été chargée dans un harnais**, depuis le premier
//  jour. Chromium retombait sur la police par défaut de la machine :
//  Inter dans mon conteneur, DejaVu Sans sur un coureur Ubuntu nu.
//
//  Deux machines, deux polices, aucune des deux n'étant celle que le
//  joueur a sous les yeux. Tous les seuils en pixels — « tient sur une
//  ligne », « garde 3 px de marge » — ont été réglés contre Inter,
//  c'est-à-dire contre MA machine. Un harnais réglé sur la machine de
//  celui qui l'écrit ne garantit rien à personne.
//
//  Et ça explique l'enchaînement des passages 79 et 80 : le job
//  s'arrête au premier harnais qui tombe, donc chaque correctif ne
//  faisait que révéler le suivant.
//
//  ── CE QU'ON FAIT ───────────────────────────────────────────────────
//
//  Les sept fichiers sont dans le dépôt, et c'est ce module qui les
//  sert. La route est posée AU MOMENT DU `goto`, donc après celle du
//  harnais : Playwright donne la priorité à la dernière inscrite, et
//  c'est la seule façon de passer devant un `**/*` déjà en place.
//
//  Les adresses sont les vraies — `fonts.googleapis.com` et
//  `fonts.gstatic.com` — pour que les pages qui portent déjà le
//  `<link>` de Google marchent sans rien changer, et que celles qui ne
//  l'ont pas reçoivent la feuille par le script d'amorce.
// ════════════════════════════════════════════════════════════════════

import { readFileSync } from "node:fs";

const DOSSIER = new URL("../assets/polices/", import.meta.url);

/*  CE QUE LE FORUM DEMANDE VRAIMENT À GOOGLE, relevé dans les trois
    pages qui portent le `<link>` :

        family=Fraunces:opsz,wght@9..144,400..700
        family=Nunito+Sans:opsz,wght@6..12,300..800
        family=Cormorant+Garamond:wght@400;600

    On embarque donc les coupes variables (axes opsz + wght), qui
    couvrent toutes les graisses d'un seul fichier, et les trois
    coupes fixes de Cormorant. Sous-ensemble latin : le forum est en
    français, et les quatre harnais qui affichent du cyrillique
    n'existent pas. */
const brut = [
  ["Nunito Sans", "normal", "200 1000", "nunito-sans-latin-opsz-normal.woff2", true],
  ["Nunito Sans", "italic", "200 1000", "nunito-sans-latin-opsz-italic.woff2", true],
  ["Fraunces", "normal", "100 900", "fraunces-latin-opsz-normal.woff2", true],
  ["Fraunces", "italic", "100 900", "fraunces-latin-opsz-italic.woff2", true],
  ["Cormorant Garamond", "normal", "400", "cormorant-garamond-latin-400-normal.woff2", false],
  ["Cormorant Garamond", "italic", "400", "cormorant-garamond-latin-400-italic.woff2", false],
  ["Cormorant Garamond", "normal", "600", "cormorant-garamond-latin-600-normal.woff2", false],
];

/*  ── LE FICHIER EST DANS L'ADRESSE, PAS AU BOUT D'UNE REQUÊTE ──────

    Première version : une route servait les sept fichiers depuis
    `https://fonts.gstatic.com/wild-mystery/…`. Ça marchait chez moi et
    pas chez le coureur du CI — `tcard` y mesurait encore DejaVu Sans
    aux passages 81 ET 82 —, et je n'ai jamais pu reproduire la panne.

    Une requête, ça se perd : une page montée par `setContent` a
    `about:blank` pour origine, donc tout est inter-origine ; une route
    peut se faire doubler ; un gestionnaire qui jette laisse la requête
    en vol, et la promesse de la police ne se dénoue plus.

    Un `data:` n'a rien de tout ça. Il coûte quatre cents kilo-octets
    de script d'amorce par page, et c'est le prix d'une mesure qui ne
    dépend plus de la machine. */
export const COUPES = brut.map(([famille, style, poids, fichier, variable]) => ({
  famille,
  style,
  poids,
  fichier,
  adresse: `data:font/woff2;base64,${
    readFileSync(new URL(fichier, DOSSIER)).toString("base64")
  }`,
  format: variable ? "woff2-variations" : "woff2",
}));

/*  `font-display: block` ET NON `swap` : un harnais qui mesure ne doit
    jamais attraper le rendu de secours. Les fichiers sont lus sur le
    disque, donc le blocage dure quelques millisecondes.

    Cette feuille ne sert QUE les pages qui portent déjà le `<link>` de
    Google ; les autres reçoivent les mêmes coupes par `FontFace`, dans
    le script d'amorce de `chromium.mjs`. */
export const FEUILLE = COUPES.map((c) =>
  `@font-face{font-family:"${c.famille}";font-style:${c.style};` +
  `font-weight:${c.poids};font-display:block;` +
  `src:url("${c.adresse}") format("${c.format}")}`
).join("\n");

/** Les familles qu'un harnais peut exiger avant de mesurer. */
export const FAMILLES = ["Nunito Sans", "Fraunces", "Cormorant Garamond"];

const FEUILLE_DE_GOOGLE = /fonts\.googleapis\.com\//;

/*  LE FILET : AUCUN FICHIER DE POLICE NE PART SUR LE RÉSEAU.
 *
 *  Les sept coupes sont déjà dans `FEUILLE`, en `data:`. Rien ne doit
 *  donc jamais demander `fonts.gstatic.com` — et si quelque chose le
 *  demande, c'est que notre feuille n'a pas été servie, et il faut le
 *  savoir TOUT DE SUITE plutôt qu'au bout de trente secondes.
 *
 *  `abort` rend la main immédiatement. Le contrôle de `chromium.mjs`
 *  lèvera ensuite avec « police manquante », qui est un message, là où
 *  une requête pendante ne donne qu'un `Timeout 30000ms exceeded` sur
 *  `setContent` — sans dire quelle ressource, ni pourquoi. */
const FICHIERS_DE_GOOGLE = /fonts\.gstatic\.com\//;
const refuser = (q) => q.abort();

//  LES PAGES QUI PORTENT DÉJÀ LE `<link>` DE GOOGLE reçoivent notre
//  feuille à la place de la sienne — mêmes familles, source locale.
//  Les autres reçoivent les mêmes coupes par `FontFace`, dans le
//  script d'amorce de `chromium.mjs`.
const servirLaFeuille = (q) =>
  q.fulfill({ contentType: "text/css; charset=utf-8", body: FEUILLE });

/** Pose la route des polices sur une page, DEVANT celle du harnais.
 *
 *  ── POURQUOI ON LA REPOSE À CHAQUE NAVIGATION ──────────────────────
 *
 *  Playwright sert la route inscrite EN DERNIER. La poser une fois
 *  pour toutes semblait suffire, et ça a tenu — jusqu'aux harnais qui
 *  naviguent avant de poser la leur :
 *
 *      confort.mjs:64   await p.goto(…)          ← on s'inscrit ici
 *      confort.mjs:71   await p.route("**\/*", …) ← il passe devant
 *      confort.mjs:93   await p.goto(…)          ← 404 sur les polices
 *
 *  On se réinscrit donc : à chaque `goto`, c'est nous la dernière,
 *  quoi que le harnais ait posé entre-temps.
 *
 *  ── ET POURQUOI ON NE SE DÉSINSCRIT PLUS ───────────────────────────
 *
 *  Il y avait un `unroute` avant le `route`, pour ne pas empiler les
 *  gestionnaires. Entre les deux, la page n'avait AUCUN gestionnaire
 *  de polices — quelques millisecondes, à chaque navigation.
 *
 *  Chez moi ça ne coûtait rien : le conteneur refuse Google Fonts, et
 *  une requête qui passe dans cette fenêtre échoue en dix
 *  millisecondes. SUR LE COUREUR DU CI, LE RÉSEAU RÉPOND : la requête
 *  part pour de bon, la feuille de Google arrive, elle réclame ses
 *  fichiers sur `gstatic`, et `setContent` — qui attend `load` —
 *  dépassait ses trente secondes. Le CI tombait sur un harnais au
 *  hasard parmi les quarante-deux, jamais le même, et jamais chez moi.
 *
 *  Deux passages rouges l'ont dit avant qu'on le comprenne, #93 sur
 *  « La page d'un sujet » et #95 sur « La liste des membres ». Le
 *  message, lui, ne disait rien : `page.setContent: Timeout 30000ms
 *  exceeded`, sans nommer la ressource.
 *
 *  Quelques gestionnaires identiques empilés sur une page ne coûtent
 *  rien ; une fenêtre sans gestionnaire coûtait un CI rouge. */
export async function servirLesPolices(page) {
  page.__wmPolices = true;
  await page.route(FEUILLE_DE_GOOGLE, servirLaFeuille);
  await page.route(FICHIERS_DE_GOOGLE, refuser);
}
