// ════════════════════════════════════════════════════════════════════
//  outils/recette.js — le passage 1 de la recette, en une fois
//
//  À COLLER DANS LA CONSOLE (F12), SUR UN SUJET DU FORUM, CONNECTÉE.
//  NE MODIFIE RIEN : des lectures, et un tableau.
//
//  ── POURQUOI UNE SONDE ET PAS UNE LISTE DE CASES ────────────────────
//
//  Les six premiers points de `docs/recette.md` demandent tous la même
//  chose : « est-ce que le code en ligne est bien celui du dépôt ? ».
//  Fait à la main, c'est un quart d'heure d'onglets et de vue source,
//  et une recette d'un quart d'heure n'est pas suivie. Fait ici, c'est
//  une seconde, et le reste de la recette garde les yeux humains pour
//  ce qui en a vraiment besoin.
//
//  ── CE QU'ELLE NE FAIT PAS ──────────────────────────────────────────
//
//  Elle ne pose AUCUNE clé. La relève répond `401` avec sa version
//  quand on l'appelle sans clé, et c'est tout ce qu'on lui demande :
//  le numéro. Une sonde qui aurait besoin d'un secret pour tourner
//  serait une sonde qu'on finirait par coller avec le secret dedans.
// ════════════════════════════════════════════════════════════════════

(async () => {
  const lignes = [];
  const dire = (quoi, verdict, detail) => lignes.push({ quoi, verdict, detail });

  //  ── 1 · D'OÙ VIENT LE SCRIPT ──────────────────────────────────────
  //
  //  LA PANNE DU 4 DÉCEMBRE. « Je ne vois pas les modifications » trois
  //  tours de suite : le dépôt était à jour, le push était parti, Pages
  //  avait déployé — et `overall_header` pointait encore jsDelivr, qui
  //  résout une branche vers un commit et GARDE cette résolution.
  //  Aucune purge n'y change rien. C'est la première chose à regarder,
  //  et c'est invisible depuis le dépôt.
  const scripts = Array.from(document.querySelectorAll("script[src]"))
    .map((x) => x.src)
    .filter((x) => x.indexOf("/js/wild-mystery.js") >= 0);
  const script = scripts.length ? scripts[scripts.length - 1] : null;

  if (script === null) {
    dire("le script", "ABSENT", "aucun <script> ne charge js/wild-mystery.js");
  } else if (script.indexOf("by-teenspirit.github.io") >= 0) {
    dire("le script", "ok", script);
  } else if (script.indexOf("jsdelivr") >= 0) {
    dire("le script", "PÉRIMÉ", `jsDelivr sert un commit figé — ${script}`);
  } else {
    dire("le script", "?", script);
  }
  if (scripts.length > 1) {
    dire(
      "un seul script",
      "DEUX",
      `${scripts.length} fois wild-mystery.js : ${scripts.join(" · ")}`,
    );
  }

  const racine = script ? script.slice(0, script.lastIndexOf("/js/")) + "/" : null;

  //  ── 2 · ET LA FEUILLE ─────────────────────────────────────────────
  //
  //  ON NE COMPTE PAS LES RÈGLES. Le 18 novembre j'ai affirmé que la
  //  feuille était périmée en « mesurant » 3 295 règles dont aucune ne
  //  parlait de nous : le navigateur REFUSE de lire les règles d'une
  //  feuille servie par un autre domaine, et mon compte sautait la
  //  nôtre en silence. Callista a collé 1,4 Mo de CSS pour rien.
  //
  //  La mesure juste est de récupérer le fichier et d'y chercher la
  //  chaîne — ou de lire le style calculé d'un élément réel.
  const feuilles = Array.from(document.querySelectorAll('link[rel="stylesheet"]'))
    .map((x) => x.href)
    .filter((x) => x.indexOf("wild-mystery.css") >= 0);
  if (feuilles.length === 0) {
    dire("la feuille", "ABSENTE", "aucun <link> ne charge css/wild-mystery.css");
  } else {
    dire("la feuille", "ok", feuilles[feuilles.length - 1]);
  }

  //  ── 3 · LA RACINE DES DONNÉES RÉPOND ──────────────────────────────
  //
  //  LA PANNE QUI A COÛTÉ DEUX MOIS : deux chemins collés à la main
  //  derrière la racine oubliaient le `data/` que les adaptateurs
  //  ajoutent eux-mêmes. `…/wild-mystery/carnet.json : HTTP 404`, toutes
  //  les cinq minutes, sans que rien ne le voie. Le garde-fou garde
  //  maintenant le dépôt ; ceci garde la ligne.
  if (racine !== null) {
    for (const f of ["data/supabase.json", "data/navigation.json", "data/carte.json"]) {
      try {
        const r = await fetch(racine + f, { credentials: "omit", cache: "no-store" });
        dire(f, r.ok ? "ok" : "HTTP " + r.status, racine + f);
      } catch (e) {
        dire(f, "INJOIGNABLE", String(e));
      }
    }
  }

  //  ── 4 · LA BASE RÉPOND, ELLE ──────────────────────────────────────
  //
  //  ET PAS LA RELÈVE : essayé le 16 décembre, `TypeError: Failed to
  //  fetch` avec ou sans clé. Ce n'est pas une panne. La fonction Edge
  //  est appelée par une tâche planifiée, jamais par une page, donc
  //  elle n'autorise AUCUNE origine — un `fetch` depuis le forum meurt
  //  au préflight, et rien ne la rendra sondable d'ici sans lui ouvrir
  //  une porte dont personne n'a besoin.
  //
  //  SON SIGNE EST AILLEURS, et il est meilleur : la FORME de la
  //  dernière carte publiée par le Maître du Jeu. C'est le passage 3 de
  //  la recette, et c'est du bout en bout — pas un numéro de version.
  //
  //  Ce qu'on peut mesurer ici, en revanche, c'est que la base répond
  //  au compte connecté : sans elle, carnet, sac et pokédex sont vides
  //  et la page ne dit rien de plus qu'un chargement un peu long.
  try {
    const config = await fetch(racine + "data/supabase.json", { credentials: "omit" })
      .then((r) => (r.ok ? r.json() : null));
    if (config && config.url && config.clePubliable) {
      const r = await fetch(config.url.replace(/\/+$/, "") + "/rest/v1/", {
        headers: { apikey: config.clePubliable },
      });
      dire("la base", r.ok ? "ok" : "HTTP " + r.status, config.url);
    } else {
      dire(
        "la base",
        "SANS CONFIGURATION",
        "data/supabase.json ne porte pas url + clePubliable",
      );
    }
  } catch (e) {
    dire("la base", "INJOIGNABLE", String(e));
  }

  //  ── 5 · AUCUN SPRITE RÉÉCHANTILLONNÉ EN DUR ───────────────────────
  //
  //  LA PANNE DU 14 ET DU 16 DÉCEMBRE, deux fois, et j'avais visé à
  //  côté la seconde. Les 955 sprites figés sont rognés au contenu :
  //  quinze seulement sont carrés, et ils vont de 29×15 à 207×185.
  //
  //  LE 14, LE DÉFAUT ÉTAIT L'AGRANDISSEMENT : `object-fit: contain`
  //  REMPLIT la boîte, donc Anorith 64×37 partait à ×1,5 dans une case
  //  de 96. Corrigé en `scale-down`, qui ne grandit jamais.
  //
  //  LE 16, « l'équipe de Jake est pixellisée aussi » : et là ce n'est
  //  PAS un agrandissement. Absol fait 59×92 dans une case de 42, donc
  //  il est RÉDUIT — et `image-rendering: pixelated` sur une réduction
  //  prend le plus proche voisin, c'est-à-dire jette une ligne sur
  //  deux. `scale-down` n'y change rien du tout.
  //
  //  D'OÙ LA MESURE JUSTE : ce qui compte n'est pas le sens du
  //  redimensionnement, c'est qu'il y en ait un pendant que `pixelated`
  //  est posé. Une boîte EXACTEMENT à la taille du sprite ne
  //  rééchantillonne rien et ne regarde pas cette ligne.
  //
  //  ET ON NE MESURE PAS `img.width` CONTRE `naturalWidth` : avec
  //  `object-fit`, la boîte n'est pas l'image. Une case de 96 qui porte
  //  un sprite de 64×37 dessine 64×37 au milieu — rien n'est agrandi,
  //  et ma première version criait quand même.
  const durs = [];
  for (const img of Array.from(document.images)) {
    if (!img.complete || img.naturalWidth === 0) continue;
    const s = getComputedStyle(img);
    if (s.imageRendering !== "pixelated") continue;
    const tient = img.naturalWidth <= img.width && img.naturalHeight <= img.height;
    const fit = s.objectFit;
    //  `scale-down` et `none` laissent l'image tranquille tant qu'elle
    //  tient. Les autres la redimensionnent de toute façon.
    const redimensionne = (fit === "scale-down" || fit === "none") ? !tient : true;
    if (redimensionne) {
      durs.push(
        `${
          img.className || img.parentElement?.className || "?"
        } ${img.naturalWidth}×${img.naturalHeight} dans ${img.width}×${img.height} (${fit})`,
      );
    }
  }
  dire(
    "les sprites",
    durs.length === 0 ? "ok" : "RÉÉCHANTILLONNÉS",
    durs.length === 0
      ? "aucun sprite redimensionné avec image-rendering: pixelated"
      : durs.join(" · "),
  );

  //  ── 6 · ET LE COMPTE QUI REGARDE ──────────────────────────────────
  //
  //  Tout le reste de la recette se lit AVEC UN COMPTE PRÉCIS. Une
  //  vérification faite en fondatrice ne dit rien de ce qu'un joueur
  //  voit, et c'est la moitié des surprises.
  const u = typeof _userdata === "object" && _userdata !== null ? _userdata : {};
  dire(
    "le compte",
    u.session_logged_in ? "connectée" : "déconnectée",
    `${u.username || "—"} · groupe ${
      u.user_level === 1 ? "fondatrice" : u.user_level || "?"
    } · gabarit ${u.tpl_used || "?"}`,
  );

  console.table(lignes);
  const fautes = lignes.filter((l) =>
    l.verdict !== "ok" && l.verdict !== "en ligne" &&
    l.verdict !== "connectée" && l.verdict !== "déconnectée"
  );
  console.log(
    fautes.length === 0
      ? "%cPassage 1 : rien à signaler. Enchaîne sur le passage 2."
      : `%cPassage 1 : ${fautes.length} chose(s) à regarder avant d'aller plus loin.`,
    "font-weight:bold",
  );
  return lignes;
})();
