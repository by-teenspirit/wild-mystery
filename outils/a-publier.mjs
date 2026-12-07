// ════════════════════════════════════════════════════════════════════
//  outils/a-publier.mjs — un gabarit, prêt à coller dans le panneau
//
//      deno task a-publier templates/viewtopic_body.nouveau.html
//
//  CE QU'IL FAIT, ET POURQUOI.
//
//  Les gabarits du dépôt sont commentés — longuement, parce qu'un
//  gabarit Forumactif est un champ de mines et qu'on y revient des
//  semaines plus tard. Mais un commentaire HTML N'EST PAS RETIRÉ par
//  Forumactif : il part dans la page de chaque visiteur, à chaque
//  chargement, et il compte dans la limite de 65 535 caractères par
//  gabarit.
//
//  Ce script enlève donc les commentaires — SAUF `BEGIN` et `END`, qui
//  ne sont pas des commentaires mais les délimiteurs de blocs du
//  moteur de Forumactif. Les effacer casserait la page.
//
//  Il vérifie aussi deux choses qu'on ne voit pas à l'œil :
//
//    · que chaque BEGIN a son END, et dans le bon ordre ;
//    · qu'on tient sous les 65 535 caractères.
// ════════════════════════════════════════════════════════════════════

import { readFileSync, writeFileSync } from "node:fs";

//  ── DEUX LIMITES, ET PAS UNE ──────────────────────────────────────
//
//  CORRIGÉ LE 7 DÉCEMBRE, après m'être trompé devant Callista.
//  J'avais mesuré `pages/carnet.html` contre 65 535 et annoncé que
//  Forumactif coupait son carnet. C'est faux : un GABARIT tient dans
//  65 535 caractères, une PAGE HTML dans 128 000. Deux champs
//  différents, deux colonnes différentes, deux limites.
//
//  Relevé dans la base du projet : `forumactif/03-js-pages-html-portail.md`
//  §3, tableau « Où peut-on mettre du HTML/CSS/JS ? » —
//    · Pages HTML (Modules › HTML & JAVASCRIPT) : 128 000
//    · Templates, annonces, widgets                : 65 535
//
//  La limite se lit donc sur la DESTINATION, pas sur l'outil : un
//  fichier de `pages/` a droit à 128 000, tout le reste à 65 535.
const LIMITE_GABARIT = 65535;
const LIMITE_PAGE = 128000;

//  ── `--verifier` : LA COPIE À COLLER SUIT-ELLE SA SOURCE ? ────────
//
//  TROUVÉ LE 4 NOVEMBRE, EN AJOUTANT LA RÉGION DE RHODE AU CARNET.
//  `pages/carnet.html` a été modifié, `pages/carnet.a-publier.html`
//  est resté tel quel, et rien ne l'a dit : c'est un fichier dérivé
//  que personne ne vérifiait. La copie à coller aurait été collée
//  sans le bloc, et la page en ligne aurait menti sans casser — le cas
//  exact de la règle 9, appliqué à une page.
//
//  Avec le drapeau, on refait la sortie en mémoire et on la compare à
//  celle du disque, sans rien écrire. C'est la règle 23 du garde-fou
//  qui l'appelle.
const verifier = Deno.args.includes("--verifier");
const chemin = Deno.args.find((a) => a !== "--verifier");
if (chemin === undefined) {
  console.error("  usage : deno task a-publier <chemin du gabarit> [--verifier]");
  Deno.exit(2);
}

const source = readFileSync(chemin, "utf8");

//  ── LES COMMENTAIRES S'EN VONT, LES BLOCS RESTENT ──────────────────
const sortie = source.replace(
  /<!--([\s\S]*?)-->/g,
  (tout, dedans) => /\b(BEGIN|END) \w/.test(dedans) ? tout : "",
)
  //  Les lignes devenues vides, et les suites de lignes vides que les
  //  commentaires laissent derrière eux.
  .replace(/^[ \t]+$/gm, "")
  .replace(/\n{3,}/g, "\n\n");

//  ── CHAQUE BEGIN A SON END ─────────────────────────────────────────
//
//  Un bloc mal fermé ne se voit pas en lisant : Forumactif avale le
//  gabarit et rend une page vide, ou pire, une page à moitié. On
//  empile les ouvertures et on vérifie que chaque fermeture dépile la
//  bonne.
const pile = [];
const fautes = [];
for (const m of sortie.matchAll(/<!--\s*(BEGIN|END) (\w+)\s*-->/g)) {
  const [, sens, nom] = m;
  if (sens === "BEGIN") pile.push(nom);
  else {
    const attendu = pile.pop();
    if (attendu !== nom) {
      fautes.push(`END ${nom} alors qu'on attendait END ${attendu ?? "rien"}`);
    }
  }
}
for (const reste of pile) fautes.push(`BEGIN ${reste} jamais fermé`);

//  ── CE QUI NE DOIT JAMAIS DISPARAÎTRE ──────────────────────────────
//
//  Les variables que Forumactif exige : sans elles, la page perd ses
//  scripts, ses permaliens ou sa multi-citation. On vérifie qu'elles
//  ont survécu au nettoyage — un commentaire mal fermé dans la source
//  pourrait en emporter une avec lui.
//  ── CE QUI NE DOIT PLUS JAMAIS REVENIR ────────────────────────────
//
//  « La date/heure actuelle est… » et « Dernière visite le… » en haut
//  de chaque page, retirées le 30 octobre. Elles sont décoratives, et
//  le gabarit d'origine de CHAQUE page les porte : à la prochaine
//  réécriture, on les recopiera sans y penser.
//
//  Le contrôle porte sur le fichier À PUBLIER, pas sur la source : les
//  commentaires du dépôt ont le droit de les nommer pour expliquer
//  pourquoi elles sont parties.
const BANNIES = [
  ["{CURRENT_TIME}", "la date du jour, retirée le 30 octobre"],
  ["{LAST_VISIT_DATE}", "la dernière visite, retirée le 30 octobre"],
];
for (const [v, pourquoi] of BANNIES) {
  if (sortie.includes(v)) fautes.push(`${v} est revenu — ${pourquoi}`);
}

const INDISPENSABLES = [
  "{PROTECT_FOOTER}",
  "{TOPIC_ID}",
  "{QUICK_REPLY_FORM}",
  "post_mq",
  'id="p{postrow.displayed.U_POST_ID}"',
];
for (const v of INDISPENSABLES) {
  if (source.includes(v) && sortie.includes(v) === false) {
    fautes.push(`${v} a disparu au nettoyage`);
  }
}

const destination = chemin.replace(/(\.nouveau)?\.html$/, ".a-publier.html");
//  UNE PAGE DE `pages/` VA DANS LE CHAMP DES PAGES HTML, qui accepte
//  128 000 caractères ; tout le reste part dans un champ à 65 535.
const LIMITE = /(^|\/)pages\//.test(chemin) ? LIMITE_PAGE : LIMITE_GABARIT;
const OU = LIMITE === LIMITE_PAGE ? "le champ des pages HTML" : "le panneau";

if (verifier) {
  let ancien = null;
  try {
    ancien = readFileSync(destination, "utf8");
  } catch {
    console.error(`  ${destination} n'existe pas — lance « deno task a-publier ${chemin} »`);
    Deno.exit(1);
  }
  if (ancien !== sortie) {
    console.error(
      `  ${destination} ne correspond plus à ${chemin} — ` +
        `lance « deno task a-publier ${chemin} »`,
    );
    Deno.exit(1);
  }
  console.log(`  ${destination} : à jour (${sortie.length} caractères).`);
  Deno.exit(0);
}

writeFileSync(destination, sortie);

const gagne = source.length - sortie.length;
console.log();
console.log(`  ${destination}`);
console.log(
  `  ${sortie.length} caractères sur ${LIMITE} — ` +
    `${LIMITE - sortie.length} de marge  (${gagne} retirés en commentaires)`,
);
console.log(`  ${pile.length === 0 ? "tous les blocs sont fermés" : ""}`);

if (sortie.length > LIMITE) {
  fautes.push(`${sortie.length - LIMITE} caractères DE TROP : ${OU} coupera`);
}

if (fautes.length > 0) {
  console.log();
  for (const f of fautes) console.log(`  DÉFAUT ${f}`);
  console.log();
  Deno.exit(1);
}
console.log();
