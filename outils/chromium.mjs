// ════════════════════════════════════════════════════════════════════
//  Où est Chromium — une seule réponse, pour tous les harnais.
//
//  ── POURQUOI CE FICHIER EXISTE ──────────────────────────────────────
//
//  Le 23 novembre, le harnais du sujet n'a pas démarré :
//
//      Executable doesn't exist at
//      /opt/pw-browsers/chromium_headless_shell-1194/…
//
//  Sa liste de chemins était FIGÉE sur une version de Playwright, et la
//  machine en avait une autre. Trente harnais portent la même liste
//  recopiée ; seul celui du carnet cherchait vraiment, parce qu'il
//  s'était déjà cogné au problème.
//
//  **UNE LISTE RECOPIÉE TRENTE FOIS EST UNE LISTE QU'ON NE MET À JOUR
//  NULLE PART.** Celle-ci vit à un seul endroit, et la mise à jour
//  suivante se fera une fois.
//
//  ── ET SURTOUT : UN HARNAIS QUI NE DÉMARRE PAS DOIT ÉCHOUER ─────────
//
//  C'est le vrai défaut, et il est pire que le chemin. Le lancement
//  ratait dans une promesse de haut niveau, Deno rendait **le code
//  0**, et le CI lisait « réussi » sur un harnais qui n'avait pas
//  ouvert une seule page. Un contrôle qui ne tourne pas ne doit jamais
//  ressembler à un contrôle qui passe.
//
//  `ouvrirChromium` lève une erreur claire plutôt que de rendre une
//  valeur, et les harnais sortent en code 1.
// ════════════════════════════════════════════════════════════════════

/*  CEUX QU'ON CONNAÎT, essayés en premier : c'est le cas ordinaire du
    CI, et un `stat` coûte moins qu'un parcours de dossier. */
/*  `CHROME` EN PREMIER : les trente-quatre autres harnais le lisent
    déjà, et quelqu'un qui le règle a une raison qui vaut mieux que
    notre liste. */
const CONNUS = [
  Deno.env.get("CHROME"),
  "/opt/pw-browsers/chromium-1194/chrome-linux/chrome",
  "/opt/pw-browsers/chromium/chrome-linux64/chrome",
].filter((c) => c !== undefined && c !== "");

/*  ── `/root` N'EST PAS LE FOYER DE TOUT LE MONDE ───────────────────

    Relevé le 9 décembre, au passage 76, en ajoutant au CI les quinze
    harnais qu'il ne lançait pas :

        error: Aucun Chromium trouvé sous /opt/pw-browsers ni
        /root/.cache/ms-playwright.

    L'étape d'avant venait pourtant de l'installer. Playwright le range
    sous `$HOME/.cache/ms-playwright`, et sur un coureur GitHub `$HOME`
    vaut `/home/runner` — pas `/root`. Le chemin était écrit pour MON
    conteneur, où je suis root, et il n'a jamais valu ailleurs.

    VINGT ET UN HARNAIS passent par ici. Aucun n'avait jamais pu
    démarrer dans le CI ; trois seulement y étaient lancés, et ils
    tombaient sur cette ligne. Les ajouter au CI est ce qui l'a dit.

    `PLAYWRIGHT_BROWSERS_PATH` d'abord, parce que c'est la réponse de
    Playwright lui-même quand quelqu'un l'a réglé. */
const RACINES = [
  Deno.env.get("PLAYWRIGHT_BROWSERS_PATH"),
  Deno.env.get("HOME") === undefined
    ? undefined
    : `${Deno.env.get("HOME")}/.cache/ms-playwright`,
  "/root/.cache/ms-playwright",
  "/opt/pw-browsers",
].filter((r) => r !== undefined && r !== "");
const DEDANS = ["chrome-linux/chrome", "chrome-linux64/chrome"];

/** Le chemin d'un Chromium utilisable, ou `undefined`.
 *
 *  ON ÉCARTE `chromium_headless_shell` : c'est le paquet réduit que
 *  Playwright installe à côté, il ne range pas son binaire dans un
 *  dossier `chrome-linux`, et c'est précisément celui sur lequel le
 *  message d'erreur du 23 novembre pointait. */
export function chercherChromium() {
  for (const c of CONNUS) {
    try {
      Deno.statSync(c);
      return c;
    } catch { /* suivant */ }
  }
  //  LE PLUS RÉCENT GAGNE : plusieurs versions cohabitent après une
  //  mise à jour de Playwright, et `chromium-1243` doit l'emporter sur
  //  `chromium-1194` resté là. Le tri est sur le numéro, pas sur le
  //  texte — sinon « 1194 » passerait après « 1243 » une fois sur
  //  deux selon la longueur.
  const trouves = [];
  for (const base of RACINES) {
    let entrees;
    try {
      entrees = [...Deno.readDirSync(base)];
    } catch {
      continue;
    }
    for (const e of entrees) {
      if (!e.name.startsWith("chromium") || e.name.includes("headless_shell")) continue;
      for (const n of DEDANS) {
        const c = `${base}/${e.name}/${n}`;
        try {
          Deno.statSync(c);
          trouves.push([Number(/(\d+)$/.exec(e.name)?.[1] ?? 0), c]);
        } catch { /* suivant */ }
      }
    }
  }
  trouves.sort((a, b) => b[0] - a[0]);
  return trouves[0]?.[1];
}

/** Ouvre Chromium, ou LÈVE.
 *
 *  Elle lève plutôt que de rendre `{}` à `launch` : sans
 *  `executablePath`, Playwright cherche son propre paquet, ne le
 *  trouve pas, et affiche une bannière « npx playwright install » qui
 *  ressemble à un conseil plutôt qu'à une panne. */
export async function ouvrirChromium(chromium, options = {}) {
  const chemin = chercherChromium();
  if (chemin !== undefined) {
    return habiller(await chromium.launch({ ...options, executablePath: chemin }));
  }
  //  ── RIEN DE CONNU : ON LAISSE PLAYWRIGHT RÉPONDRE, PUIS ON LÈVE ───
  //
  //  Lever tout de suite était une erreur, et elle a coûté le passage
  //  76. Playwright sait où il a rangé ses navigateurs — c'est ce que
  //  font les trente-quatre harnais qui lisent `CHROME` et retombent
  //  sur lui, et c'est pour ça qu'eux démarraient dans le CI quand
  //  ceux d'ici s'arrêtaient.
  //
  //  Ce qu'on garde du 23 novembre, c'est l'essentiel : si Playwright
  //  non plus ne trouve rien, on LÈVE, avec un message qui dit les
  //  deux tentatives — jamais un harnais qui rend 0 sans avoir ouvert
  //  une page. La bannière « npx playwright install » reste enveloppée
  //  dans une phrase qui la nomme pour ce qu'elle est : une panne.
  try {
    return habiller(await chromium.launch(options));
  } catch (cause) {
    throw new Error(
      `Aucun Chromium utilisable : ni sous ${RACINES.join(", ")}, ` +
        "ni là où Playwright range les siens. " +
        "`deno task test:navigateur` en installe un, ou règle `CHROME`.",
      { cause },
    );
  }
}

// ════════════════════════════════════════════════════════════════════
//  ET LA POLICE DES JOUEURS, SUR CHAQUE PAGE
//
//  Le pourquoi est écrit en tête de `polices.mjs` : les harnais
//  mesuraient la police par défaut de la machine, Inter chez moi,
//  DejaVu Sans sur le coureur. Le correctif tient ici parce que les
//  cinquante-six harnais passent tous par `newPage`, et aucun
//  n'appelle `newContext` — un seul point de passage, une seule fois à
//  corriger le jour où ça bouge.
// ════════════════════════════════════════════════════════════════════

import { COUPES, FAMILLES, servirLesPolices } from "./polices.mjs";

/*  ── PAS DE `<style>`, DES `FontFace` ──────────────────────────────

    Première version : créer une balise `<style>` et l'accrocher au
    document. Elle est tombée sur les cinquante-trois harnais d'un
    coup :

        DÉFAUT erreur JS — Cannot read properties of null
                           (reading 'appendChild')

    Un script d'amorce tourne AVANT que le document existe — c'est tout
    l'intérêt, et c'est aussi pourquoi il n'y a ni `head` ni
    `documentElement` à ce moment-là. L'API FontFace, elle, n'a besoin
    d'aucun nœud.

    La promesse est posée sur `window` parce que `document.fonts.load`
    ne sait attendre QUE les coupes déjà inscrites : sans elle, la
    navigation pourrait mesurer entre le début du chargement et
    l'inscription, et retomber sur la police de la machine sans que
    rien ne le dise. */
const AMORCE = (coupes) => {
  window.__wmPolices = Promise.all(coupes.map((c) => {
    const f = new FontFace(c.famille, `url("${c.adresse}") format("${c.format}")`, {
      style: c.style,
      weight: c.poids,
      display: "block",
    });
    return f.load().then((pret) => document.fonts.add(pret));
  }));
};

/** Mesure un mot dans la famille voulue, puis dans une famille qui
 *  n'existe pas. Deux largeurs égales veulent dire que la vraie police
 *  n'est pas là et qu'on s'apprêtait à mesurer du vide. */
const CONTROLE = (familles) => {
  if (!document.body) return null;
  const large = (f) => {
    const s = document.createElement("span");
    s.textContent = "tenebres+spectre";
    s.style.cssText = `position:absolute;left:-9999px;top:0;white-space:pre;font:16px ${f}`;
    document.body.appendChild(s);
    const l = s.getBoundingClientRect().width;
    s.remove();
    return l;
  };
  const temoin = large('"WM-Police-Qui-N-Existe-Pas", monospace');
  return familles.filter((f) => large(`"${f}", monospace`) === temoin);
};

async function apresNavigation(page) {
  /*  ── ON N'ÉCARTE PAS UNE PAGE SUR SON ADRESSE ──────────────────────

      Première version : « si l'adresse ne commence pas par http, on
      passe ». Ça écartait exactement les pages qui en avaient le plus
      besoin — celles montées par `setContent`, dont l'adresse est
      `about:blank`, et qui sont la moitié des harnais.

      Personne n'attendait donc les polices sur ces pages-là. Chez moi,
      la lecture du disque gagnait la course et tout passait ; chez le
      coureur du CI, elle la perdait, et `tcard` mesurait encore
      DejaVu Sans :

          DÉFAUT les doubles types tiennent sur une ligne, avec de la
          marge — {"paire":"tenebres+vol","marge":-3,"lignes":2}

      alors que la même paire garde 5 px avec la vraie police. Le
      garde-fou ne criait pas : il était sauté par la même ligne.

      Ce qui décide maintenant, c'est la présence de notre script
      d'amorce. Là où il a tourné, on attend et on vérifie ; là où il
      n'a pas tourné — page d'erreur de Chromium, document fermé —, il
      n'y a rien à attendre et aucun harnais ne mesure. */
  let pret = false;
  try {
    pret = await page.evaluate(async (familles) => {
      if (window.__wmPolices === undefined) return false;
      /*  UNE POLICE QUI ÉCHOUE NE DOIT PAS SAUTER LE CONTRÔLE. Elle
          rejette sa promesse, et laisser le rejet remonter faisait
          sortir d'ici sans rien vérifier — le seul cas où le garde-fou
          a vraiment quelque chose à dire. On avale, on continue, et
          c'est la mesure qui tranche. */
      try {
        await window.__wmPolices;
        await Promise.all(familles.flatMap((f) => [
          document.fonts.load(`400 16px "${f}"`),
          document.fonts.load(`700 16px "${f}"`),
          document.fonts.load(`italic 400 16px "${f}"`),
        ]));
        await document.fonts.ready;
      } catch { /*  la mesure dira ce qui manque  */ }
      return true;
    }, FAMILLES);
  } catch {
    return;
  }
  if (!pret) return;

  let manquantes;
  try {
    manquantes = await page.evaluate(CONTROLE, FAMILLES);
  } catch {
    return;
  }
  if (manquantes !== null && manquantes.length > 0) {
    throw new Error(
      `La police des joueurs n'est pas arrivée : ${manquantes.join(", ")}. ` +
        "Mesurer maintenant reviendrait à mesurer la police de la machine, " +
        "qui n'est celle d'aucun joueur. Voir outils/polices.mjs.",
    );
  }
}

/** Enveloppe le navigateur pour que chaque page serve les polices et
 *  les attende avant qu'un harnais ne mesure quoi que ce soit. */
function habiller(nav) {
  const vraiNewPage = nav.newPage.bind(nav);
  nav.newPage = async (...a) => {
    const page = await vraiNewPage(...a);
    await page.addInitScript(AMORCE, COUPES);

    for (const nom of ["goto", "setContent"]) {
      const vrai = page[nom].bind(page);
      page[nom] = async (...b) => {
        await servirLesPolices(page);
        const r = await vrai(...b);
        await apresNavigation(page);
        return r;
      };
    }
    return page;
  };
  return nav;
}
