// ════════════════════════════════════════════════════════════════════
//  Les sujets d'une section, rangés par compte de forum.
//
//  CE FICHIER EXISTE PARCE QUE DEUX PAGES EN ONT BESOIN. Il était dans
//  `module-repertoire.ts`, écrit pour apparier les présentations
//  validées. Le 1er décembre, le carnet a eu le même problème :
//  « Quand la Trainer card est postée : changer le bouton pour
//  "Accéder à ma Trainer Card" » — et il faut bien aller voir si elle
//  l'est. Importer le répertoire entier dans le carnet aurait tiré
//  tout son code pour une fonction de vingt lignes.
//
//  LE MOTIF, RELEVÉ SUR `/f49` LE 30 NOVEMBRE : une ligne de sujet
//  porte DEUX liens `/uN` — l'auteur dans `.topic-author`, le dernier
//  qui a répondu dans `.lastpost`. Prendre le premier `/uN` de la
//  ligne donne un sur deux de travers.
//
//  COUVERT PAR : outils/repertoire.mjs
//  Et aussi par `outils/carnet.mjs`, qui l'éprouve sur le décor de
//  `/f45` — deux liens `/uN` par ligne, comme sur le vrai forum.
// ════════════════════════════════════════════════════════════════════

/** Les adresses de présentation, par compte de forum.
 *
 *  ── LE SCRIPT LES CHERCHE, ET IL NE DEVINE PAS ─────────────────────
 *
 *  Décision du 1er décembre : pas de colonne en base, le script
 *  apparie depuis la section des présentations validées.
 *
 *  `.topic-author` EST LE SÉLECTEUR, ET IL A ÉTÉ MESURÉ. Une ligne de
 *  liste de sujets porte DEUX liens `/uN` : celui qui a ouvert le
 *  sujet, dans `.topic-author`, et celui du dernier message, dans
 *  `.lastpost`. Relevé sur `/f49` le 1er décembre — prendre « le
 *  premier lien de la ligne » aurait marché jusqu'au jour où quelqu'un
 *  répond à la présentation d'un autre, et la carte aurait alors mené
 *  à la fiche de celui qui a répondu.
 *
 *  DEUX SUJETS POUR UN MÊME COMPTE : AUCUN LIEN. Un compte qui a
 *  ouvert deux présentations validées ne dit pas laquelle est la
 *  bonne, et un lien faux est pire que pas de lien — c'est la règle du
 *  titre de la carte depuis le 13 novembre. */
export function sujetsParCompte(doc: Document): Map<number, string> {
  const vues = new Map<number, string | null>();
  for (const lien of Array.from(doc.querySelectorAll<HTMLAnchorElement>("a.topictitle"))) {
    const ligne = lien.closest("li.row, tr.row, .row");
    if (ligne === null) continue;
    const auteur = ligne.querySelector<HTMLAnchorElement>('.topic-author a[href^="/u"]');
    if (auteur === null) continue;
    const n = Number(/^\/u(\d+)/.exec(auteur.getAttribute("href") ?? "")?.[1] ?? "");
    if (!Number.isInteger(n) || n <= 0) continue;
    //  LA QUERY EST RETIRÉE : une adresse de sujet peut traîner un
    //  jeton de session, et il n'a rien à faire dans un lien publié.
    const sujet = (lien.getAttribute("href") ?? "").split("?")[0].split("#")[0];
    if (sujet === "") continue;
    //  DÉJÀ VU : on marque l'ambiguïté plutôt que de choisir.
    vues.set(n, vues.has(n) ? null : sujet);
  }
  const sortie = new Map<number, string>();
  for (const [n, sujet] of vues) if (sujet !== null) sortie.set(n, sujet);
  return sortie;
}
