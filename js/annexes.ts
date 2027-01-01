/// <reference lib="dom" />
// ════════════════════════════════════════════════════════════════════
//  js/annexes.ts — le sommaire, et RIEN d'autre
//
//  POURQUOI UN SECOND PAQUET. Les annexes sont devenues des pages
//  autonomes : « j'aimerai ne pas avoir le haut et le bas ». Une page
//  HTML Forumactif créée sans en-tête ne reçoit ni jQuery, ni
//  `_userdata`, ni les scripts de la Gestion des codes JS — donc pas
//  `wild-mystery.js` non plus. Elle charge ce qu'elle veut elle-même.
//
//  ET ELLE NE DOIT PAS CHARGER `wild-mystery.js`. Ce paquet-là réécrit
//  la barre d'outils du forum, remplit « Mes personnages », pose le
//  tchat, les territoires, le qui-est-en-ligne : tout cela suppose un
//  DOM de forum qui n'existe pas ici. Il monte aussi le switcheroo,
//  qui écrit des mots de passe dans le `localStorage` du navigateur —
//  il n'a rien à faire sur une page d'annexe, et le charger « au cas
//  où » serait l'y installer.
//
//  CE PAQUET-CI FAIT UNE SEULE CHOSE : lire `data/annexes.json` et
//  remplir le trou `[data-wm-sommaire]`. C'est ce qui garde le
//  sommaire en UN seul endroit : changer un titre reste une
//  modification de ce fichier, pas de quatorze pages collées.
//
//  LA RACINE SE DÉDUIT DE L'ADRESSE DU SCRIPT, comme dans l'autre
//  paquet : la page est servie par forumactif.com et les données par
//  GitHub Pages, donc une adresse relative chercherait au mauvais
//  endroit, et une adresse écrite en dur ici devrait être corrigée le
//  jour d'un déménagement.
// ════════════════════════════════════════════════════════════════════
import {
  poserLaBarreDuBas,
  poserLesReplis,
} from "../src/adaptateurs/navigateur/module-telephone.ts";
import {
  poserLaSuivante,
  poserLeSommaire,
  poserLesSousOnglets,
} from "../src/adaptateurs/navigateur/module-annexes.ts";
import {
  allerAuPassage,
  poserLaRechercheDesAnnexes,
} from "../src/adaptateurs/navigateur/module-recherche-annexes.ts";
import { poserLAccessibilite } from "../src/adaptateurs/navigateur/module-confort.ts";
import { poserLesIcones } from "../src/adaptateurs/navigateur/module-icones-des-annexes.ts";
import { poserLesInfobulles } from "../src/adaptateurs/navigateur/module-equipe.ts";
import {
  poserLaProtection,
  suivreLesVilles,
} from "../src/adaptateurs/navigateur/module-protection.ts";
import {
  PLACES_DES_ANNEXES,
  poserLesPlacesDesAnnexes,
} from "../src/adaptateurs/navigateur/module-places-des-annexes.ts";
import { rolesDepuis } from "../src/navigateur/roles.ts";
import { poserLesFiltres } from "../src/adaptateurs/navigateur/module-personnages.ts";
import { poserLeQuestionnaire } from "../src/adaptateurs/navigateur/module-questionnaire.ts";
import {
  direLEtat,
  poserLeRepertoire,
  poserLesPersonnages,
  remplacerLeRepertoire,
} from "../src/adaptateurs/navigateur/module-repertoire.ts";
import { poserLaTableDesTypes } from "../src/adaptateurs/navigateur/module-table-des-types.ts";
import { poserLeTheme } from "../src/adaptateurs/navigateur/module-theme-annexe.ts";
import { Preferences } from "../src/navigateur/preferences.ts";
import { poserLesSpritesNets } from "../src/adaptateurs/navigateur/module-sprites-nets.ts";
import { poserLeStyleDesSprites } from "../src/adaptateurs/navigateur/module-style-des-sprites.ts";
import { StockageLocal } from "../src/adaptateurs/navigateur/stockage.ts";
import { adresseDuScript, racineDesDonnees } from "../src/adaptateurs/navigateur/catalogue.ts";
import { appeler } from "../src/adaptateurs/navigateur/supabase.ts";
import { configDepuis } from "../src/adaptateurs/navigateur/registre.ts";
import { groupesDepuis } from "../src/navigateur/repertoire.ts";
import { fichiersDe, lireLeBottin } from "../src/adaptateurs/navigateur/bottin-du-forum.ts";

const RACINE = racineDesDonnees(adresseDuScript(document));

async function poser(): Promise<void> {
  if (RACINE === null) return;
  if (document.querySelector("[data-wm-sommaire]") === null) return;
  const donnees = await fetch(`${RACINE}annexes.json`, { credentials: "omit" })
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null);
  poserLeSommaire({ doc: document, donnees });
  //  LE BOUTON « SUIVANTE » VIENT DU MÊME FICHIER. Écrit à la
  //  construction, il pointait sur `#` tant que la page d'après
  //  n'existait pas ; refait ici, il saute les pages absentes et se
  //  réveille dès qu'une adresse est remplie — sans recoller.
  poserLaSuivante({ doc: document, donnees });
  //  LA RECHERCHE LIT LES PAGES DU FORUM, à la première ouverture :
  //  `same-origin` pour qu'un forum fermé aux invités réponde au membre.
  poserLaRechercheDesAnnexes({
    doc: document,
    donnees,
    lire: async (adresse) => {
      const r = await fetch(adresse, { credentials: "same-origin" });
      if (!r.ok) throw new Error(`${adresse} : ${r.status}`);
      return await r.text();
    },
  });
}

//  LE THÈME NE DÉPEND D'AUCUN FICHIER, donc il est posé tout de suite
//  et pas après la requête : attendre le sommaire pour habiller la page
//  la ferait clignoter du clair au sombre sous les yeux du joueur.
const prefs = new Preferences(new StockageLocal());
poserLeTheme(document, prefs);

//  ── LES TROIS RÉGLAGES DE CONFORT, SUR LES ANNEXES AUSSI ────────────
//
//  Demandé le 8 novembre : « ajoute le module d'accessibilité dans les
//  annexes aussi ».
//
//  Il n'y était pas, et ce n'était pas un oubli de configuration : les
//  pages d'annexe sont servies par le système de pages HTML de
//  Forumactif, `overall_header` ne les habille pas, et elles ne
//  chargent que ce fichier-ci. Mesuré sur la page des arènes en ligne : zéro
//  `.wm-coin`, donc zéro réglage — `poserLAccessibilite` cherchait un
//  coin d'outils qui n'existe pas ici.
//
//  Il s'accroche donc à la barre de retour, qui porte déjà le bouton de
//  thème. APRÈS `poserLeTheme`, et c'est une dépendance d'ordre : les
//  deux visent la même barre, et on veut le thème en premier — c'est
//  celui qu'on cherche le plus souvent.
poserLAccessibilite(document, prefs);

//  ── LES SPRITES NETS (22 décembre) ─────────────────────────────────
//  Chaque sprite de la page s'affiche à une échelle nette : voir
//  `module-sprites-nets.ts`.
poserLesSpritesNets(document);

//  ── LE STYLE DES SPRITES CHOISI PAR LE JOUEUR (22 décembre) ────────
//  Ne charge rien tant qu'on garde le style du forum : voir
//  `module-style-des-sprites.ts`.
poserLeStyleDesSprites(
  document,
  new Preferences(new StockageLocal()),
  racineDesDonnees(adresseDuScript(document)),
);

//  ── LA TABLE DES TYPES ──────────────────────────────────────────────
//
//  Une seule annexe porte l'ancre ; sur les treize autres la fonction
//  rend `false` sans rien chercher. Tant qu'elle n'a pas abouti, le
//  paragraphe écrit dans la page dit la même chose en moins pratique.
void poserLaTableDesTypes({
  doc: document,
  racine: racineDesDonnees(adresseDuScript(document)),
});

//  ── LES INFOBULLES DES ÉQUIPES ──────────────────────────────────────
//
//  AVANT LES SOUS-ONGLETS, et c'est une dépendance d'ordre : les
//  sections se replient juste après, et une bulle construite dans une
//  section déjà cachée coûterait un calcul de mise en page pour rien.
//  La fonction ne fait rien sur les treize autres annexes : elle ne
//  touche que les cases qui portent `data-wm-bulle`.
poserLesInfobulles(document);
poserLesIcones(document);

//  LES SOUS-ONGLETS NE DÉPENDENT D'AUCUN FICHIER non plus : les
//  sections sont dans la page. On les pose tout de suite, avant la
//  requête du sommaire, pour que la page ne s'affiche pas dépliée une
//  seconde avant de se replier sous les yeux du lecteur.
poserLesSousOnglets(document);

//  LES FILTRES DE L'ANNEXE 11, pour la même raison : les quatorze
//  fiches sont dans la page, la barre qui les trie est posée ici. Sur
//  les treize autres annexes, il n'y a pas de liste et la fonction ne
//  fait rien.
poserLesFiltres(document);

//  ── LE QUESTIONNAIRE DES SIX NATURES, DANS L'ANNEXE 07 ──────────────
//
//  Les huit questions sont écrites DANS la page par
//  `outils/annexe-groupes.py` : rien à charger, et sans ce script on
//  peut quand même répondre — il ne manque que le compte. Sur les
//  treize autres annexes, il n'y a pas de `[data-wm-questionnaire]` et
//  la fonction ne fait rien.
poserLeQuestionnaire(document);

//  ── LA BARRE DU RÉPERTOIRE ──────────────────────────────────────────
//
//  La page du répertoire des personnages n'est pas une annexe — elle
//  n'a ni numéro ni sommaire — mais elle emprunte la même enveloppe et
//  charge donc ce paquet-ci. Lui donner le sien aurait voulu dire un
//  quatrième fichier à construire et à servir pour deux cents lignes.
//
//  Comme les filtres au-dessus : les cartes sont dans la page, la barre
//  qui les trie est posée ici, et sur les quatorze annexes la fonction
//  ne trouve pas de `[data-wm-repertoire]` et ne fait rien.
//
//  ── ET LA PAGE SE MET À JOUR TOUTE SEULE ───────────────────────────
//
//  « On pourrait avoir plusieurs personnes à valider par semaine »,
//  13 novembre : recoller la page à chaque validation ne tiendrait pas.
//  Le même contenu est servi par Pages, et on le pose AVANT la barre.
//
//  AVANT, ET PAS APRÈS : poser la barre sur les cartes collées puis
//  les remplacer ferait clignoter la page et perdrait la recherche en
//  cours de frappe. On attend donc la requête — quelques centaines de
//  millisecondes — et si elle échoue, on pose sur ce qui est collé,
//  qui est juste au jour du collage.
async function poserLeRepertoireAJour(): Promise<void> {
  if (document.querySelector("[data-wm-repertoire]") === null) {
    poserLeRepertoire(document);
    return;
  }
  if (RACINE === null) {
    direLEtat(document, "panne");
    return;
  }
  const racine = RACINE;

  //  ── LE FICHIER SERVI NE PORTE PLUS QUE DES COQUILLES ──────────────
  //
  //  « les bottins [...] doivent se baser sur le répertoire des
  //  personnages correctement. Pas autre chose. » — 3 décembre. La
  //  colonne de gauche se déduit des MÊMES personnages que les cartes,
  //  et `poserLesBottins` la remplit juste après elles.
  //
  //  CE FICHIER SERT ENCORE, mais à autre chose : il porte le CADRE de
  //  la colonne — l'enseigne, le rond, le conteneur d'onglets. Le jour
  //  où ce cadre change, une page collée il y a trois semaines le
  //  reçoit sans être recollée. Il ne contient plus un seul nom, donc
  //  il ne peut plus vieillir.
  const contenu = await fetch(`${RACINE}repertoire-contenu.json`, {
    credentials: "omit",
  }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  if (remplacerLeRepertoire(document, contenu)) poserLesSousOnglets(document);

  //  ── ET LES CARTES VIENNENT DE LA BASE, 1er décembre ───────────────
  //
  //  « Pourquoi quand j'ajoute un personnage dans "Valider un
  //  personnage" dans la DB, le répertoire ne s'actualise pas ? »
  //
  //  Parce que ce qui précède lit un FICHIER DU DÉPÔT. La page se
  //  mettait bien à jour toute seule — mais depuis
  //  `repertoire-contenu.json`, qui ne change qu'avec un
  //  `python3 outils/repertoire.py` et un push. La boucle était donc
  //  « un commit par validation », ce qui avait justement été écarté
  //  le 30 novembre.
  const config = await fetch(`${RACINE}supabase.json`, { credentials: "omit" })
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null);
  const acces = configDepuis(config);
  if (acces === null) {
    direLEtat(document, "panne");
    return;
  }

  //  LES SIX GROUPES VIENNENT DE LEUR SEULE SOURCE, comme en Python :
  //  la pastille porte la clé en classe et le NOM en texte, et une
  //  seconde liste finirait par ne plus dire « Sérieux » pareil.
  const groupes = groupesDepuis(
    await fetch(`${RACINE}groupes.json`, { credentials: "omit" })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null),
  );

  await poserLesPersonnages({
    doc: document,
    groupes,
    images: RACINE.replace(/data\/$/, "assets/"),
    //  LES PERSONNAGES, LES VISAGES RETENUS ET LES FICHIERS des bottins :
    //  `bottin-du-forum.ts` les réunit, pour cette page et pour la fiche
    //  de présentation.
    lire: () =>
      lireLeBottin({
        fichier: fichiersDe(racine),
        base: (fonction) => appeler(acces, fonction, {}),
      }),
    //  LES SECTIONS DU FORUM, lues pour apparier les deux boutons du
    //  pied de chaque carte — sa présentation et sa fiche de liens.
    //  `same-origin` parce que ce sont des pages du forum : sans les
    //  cookies, un forum fermé aux invités rendrait la page de
    //  connexion.
    sujets: async (chemin: string) => {
      const r = await fetch(chemin, { credentials: "same-origin" });
      if (!r.ok) return null;
      return new DOMParser().parseFromString(await r.text(), "text/html");
    },
  });
}
//  L'ANNEXE 16 (0212) : qui tient quelle place. La page se lit déjà sans.
//  Et les places des annexes 04, 06, 07 et 13, depuis le 1er janvier 2027.
async function poserLesPlacesAJour(): Promise<void> {
  if (RACINE === null) return;
  const acces = configDepuis(
    await fetch(`${RACINE}supabase.json`, { credentials: "omit" })
      .then((r) => (r.ok ? r.json() : null)),
  );
  if (acces === null) return;
  const roles = rolesDepuis(await appeler(acces, "les_roles", {}));
  poserLaProtection(document, roles);
  poserLesPlacesDesAnnexes(document, roles);
}
if (document.querySelector(`[data-wm-protection], ${PLACES_DES_ANNEXES}`) !== null) {
  suivreLesVilles(document);
  poserLesPlacesAJour().catch(() => {});
  //  ON REVIENT SUR LA PAGE restée ouverte : une place a pu être donnée
  //  entre-temps. Pas plus d'une lecture toutes les trente secondes.
  let lu = Date.now();
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible" || Date.now() - lu < 30_000) return;
    lu = Date.now();
    poserLesPlacesAJour().catch(() => {});
  });
}

poserLeRepertoireAJour().catch(() => direLEtat(document, "panne"));

//  LA PAGE RESTE LISIBLE SANS CE SCRIPT. Le texte est dans la page, en
//  vrai HTML ; sans sommaire il manque une navigation, pas le contenu.
//  C'est pour ça qu'on n'attend rien et qu'on n'affiche aucune erreur.
poser().catch(() => {});

//  LE TÉLÉPHONE : la barre du bas ouvre le sommaire, et les blocs se
//  replient. Rien de tout ça ne se voit au-dessus de 760 px.
poserLaBarreDuBas(document, "annexe");
poserLesReplis(document);

//  ON ARRIVE D'UNE RECHERCHE : le bon paragraphe, APRÈS les onglets et
//  les replis puisqu'il faut les ouvrir. Une seconde fois quand les
//  images sont là, elles poussent la page — sauf si on a déjà bougé.
//  L'ANCRE EST GARDÉE : ouvrir un onglet la remplace par la sienne.
const ANCRE = location.hash;
if (allerAuPassage(document, ANCRE)) {
  let bouge = false;
  for (const geste of ["wheel", "touchstart", "keydown", "pointerdown"]) {
    addEventListener(geste, () => (bouge = true), { once: true, passive: true });
  }
  addEventListener("load", () => {
    if (!bouge) allerAuPassage(document, ANCRE);
  });
}
