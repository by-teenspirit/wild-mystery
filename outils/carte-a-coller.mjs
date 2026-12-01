// ════════════════════════════════════════════════════════════════════
//  outils/carte-a-coller.mjs — le gabarit de la carte dérive du code
//
//      deno task carte-a-coller             # réécrit le gabarit
//      deno task carte-a-coller --verifier  # ne l'écrit pas, le compare
//
//  ── POURQUOI UNE TÂCHE, ET PAS UN SECOND HTML ───────────────────────
//
//  Le bouton de `/f45` écrit le code de la carte dans l'éditeur. Ce
//  code vivait jusqu'ici dans `templates/carte-dresseur.a-coller.html`,
//  à la main ; le bouton en aurait fait une seconde copie.
//
//  Donc `src/navigateur/carte-a-coller.ts` est la SOURCE, et ce script
//  réécrit le bloc du gabarit entre ses deux marqueurs. La prose du
//  gabarit — son long commentaire d'en-tête, ses exemples pour qui le
//  remplit à la main — n'est pas touchée : c'est de la prose, pas du
//  code.
//
//  `--verifier` EST CE QUE LE CI LANCE : si quelqu'un modifie le
//  gabarit à la main, le contrôle tombe et dit lequel des deux a bougé.
//  C'est la même discipline que `outils/starters.py`.
// ════════════════════════════════════════════════════════════════════

import { readFileSync, writeFileSync } from "node:fs";
import { A_REMPLIR, arenesPourLaCarte, codeDeLaCarte } from "../src/navigateur/carte-a-coller.ts";

const R = new URL("..", import.meta.url).pathname;
const GABARIT = `${R}templates/carte-dresseur.a-coller.html`;
const DEBUT = "<!-- ▼▼▼ DÉBUT DU CODE À COPIER ▼▼▼ -->";
const FIN = "<!-- ▲▲▲ FIN DU CODE À COPIER ▲▲▲ -->";

const arenes = arenesPourLaCarte(
  JSON.parse(readFileSync(`${R}data/arenes.json`, "utf8")),
);
if (arenes.length === 0) {
  console.error("data/arenes.json n'a donné aucune arène — rien n'est écrit.");
  Deno.exit(1);
}

const code = codeDeLaCarte(A_REMPLIR, arenes);
const actuel = readFileSync(GABARIT, "utf8");

const i = actuel.indexOf(DEBUT);
const j = actuel.indexOf(FIN);
if (i < 0 || j < 0 || j < i) {
  console.error(`Les deux marqueurs du gabarit sont introuvables : ${GABARIT}`);
  Deno.exit(1);
}

const voulu = `${actuel.slice(0, i + DEBUT.length)}\n${code}\n${actuel.slice(j)}`;

if (Deno.args.includes("--verifier")) {
  if (voulu !== actuel) {
    console.error(
      "templates/carte-dresseur.a-coller.html n'est plus d'accord avec\n" +
        "src/navigateur/carte-a-coller.ts, qui en est la source.\n\n" +
        "  deno task carte-a-coller       puis\n" +
        "  python3 outils/minifier-le-code.py",
    );
    Deno.exit(1);
  }
  console.log(
    `  carte à coller : ${arenes.length} badges, ${code.length} caractères, ` +
      "gabarit d'accord avec sa source.",
  );
  Deno.exit(0);
}

writeFileSync(GABARIT, voulu);
console.log(
  `  templates/carte-dresseur.a-coller.html — ${code.length} caractères, ` +
    `${arenes.length} badges.\n` +
    "  Puis : python3 outils/minifier-le-code.py",
);
