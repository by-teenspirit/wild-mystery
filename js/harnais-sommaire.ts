/// <reference lib="dom" />
// ════════════════════════════════════════════════════════════════════
//  js/harnais-sommaire.ts
//
//  Une porte d'entrée pour le harnais de contraste, et rien d'autre.
//  Elle expose `poserLeSommaire` au harnais, qui mesure ainsi le VRAI
//  balisage du module au lieu d'un balisage recopié à la main — une
//  feuille vérifiée contre un faux balisage ne vérifie rien.
//
//  Elle n'est jamais servie au forum : `overall_header` ne charge que
//  `wild-mystery.js`.
// ════════════════════════════════════════════════════════════════════
import { poserLesCopies } from "../src/adaptateurs/navigateur/module-copier-le-code.ts";
import {
  poserLaBarreDuBas,
  poserLaRechercheDeBoutique,
  poserLesReplis,
} from "../src/adaptateurs/navigateur/module-telephone.ts";
import { avecLesRoles, preLiensDuStaff } from "../src/navigateur/repertoire-des-pre-liens.ts";
import { arenesDepuis, rolesDepuis } from "../src/navigateur/roles.ts";
import { poserLesPostesDesRoles } from "../src/adaptateurs/navigateur/module-postes-des-roles.ts";
import {
  forumDuRepertoire,
  lireLesPreLiens,
  memoireDeSession,
  poserLeRepertoireDesPreLiens,
} from "../src/adaptateurs/navigateur/module-repertoire-des-pre-liens.ts";
import {
  dessinerLesTrocs,
  poserLeTableauDuMarche,
} from "../src/adaptateurs/navigateur/module-marche.ts";
import { lireLeMarche, lireMonMarche } from "../src/navigateur/marche.ts";
import { lireLeTableau } from "../src/navigateur/demandes-de-rp.ts";
import {
  poserLeFormulaireDeDemande,
  poserLeTableauDesDemandes,
} from "../src/adaptateurs/navigateur/module-demandes-de-rp.ts";
import {
  dessinerLesDemandesDeMiracle,
  poserLeGuichetDuMiracle,
} from "../src/adaptateurs/navigateur/module-miracle.ts";
import { lireMonMiracle } from "../src/navigateur/miracle.ts";
import {
  dessinerLesDemandesDuRefuge,
  poserLeGuichetDuRefuge,
} from "../src/adaptateurs/navigateur/module-refuge.ts";
import { lireLeRefuge, lireMonRefuge } from "../src/navigateur/refuge.ts";
import { lireMesOeufs } from "../src/navigateur/oeufs.ts";
import {
  poserLaSuivante,
  poserLeSommaire,
} from "../src/adaptateurs/navigateur/module-annexes.ts";
import {
  dessinerLesDepots,
  dessinerLesReprises,
} from "../src/adaptateurs/navigateur/module-depot.ts";
import { BrouillonForumactif } from "../src/adaptateurs/navigateur/editeur.ts";
import { masquerLesMarqueurs } from "../src/adaptateurs/navigateur/marqueurs.ts";
import {
  allerAuPassage,
  lireLesBlocs,
  poserLaRechercheDesAnnexes,
} from "../src/adaptateurs/navigateur/module-recherche-annexes.ts";
import { poserLesSousOnglets } from "../src/adaptateurs/navigateur/module-annexes.ts";
import { ancreDe } from "../src/navigateur/recherche-annexes.ts";
import { poserLeTheme } from "../src/adaptateurs/navigateur/module-theme-annexe.ts";
import { poserLesAvertissements } from "../src/adaptateurs/navigateur/module-tw.ts";
import { poserLeProfil } from "../src/adaptateurs/navigateur/module-profil.ts";
import {
  poserLesPortes,
  poserSonJeu,
} from "../src/adaptateurs/navigateur/module-profil-jeu.ts";
import { decorDesSprites } from "../src/adaptateurs/navigateur/module-tcard.ts";
import {
  poserLInfobulle,
  type ReglagesDInfobulle,
} from "../src/adaptateurs/navigateur/module-infobulle.ts";
import {
  type DependancesDuPreLien,
  poserLePreLien,
} from "../src/adaptateurs/navigateur/module-pre-lien.ts";
import { STYLE_PAR_DEFAUT } from "../src/navigateur/sprites.ts";
import { Preferences } from "../src/navigateur/preferences.ts";
import { poserLeRecap } from "../src/adaptateurs/navigateur/module-recap.ts";
import { poserLeBilan } from "../src/adaptateurs/navigateur/module-bilan.ts";
import {
  brancherLeNouveauSujet,
  habillerLeMessenger,
  marquerMesMessages,
} from "../src/adaptateurs/navigateur/module-messenger.ts";
import {
  type CarteDesVignettes,
  lireLaCarteDesVignettes,
} from "../src/application/vignette-objet.ts";
import { StockageLocal } from "../src/adaptateurs/navigateur/stockage.ts";
import {
  poserLaPlanche,
  remplirLaReponse,
} from "../src/adaptateurs/navigateur/module-fossiles.ts";
import { lireLesFossiles } from "../src/navigateur/fossiles.ts";
import {
  poserLaPlancheDeDepot,
  poserLaReprise,
  poserLesOeufsALaPension,
  poserLeTableau,
  reprisesDuLecteur,
} from "../src/adaptateurs/navigateur/module-pension.ts";
import { lireMaPension } from "../src/navigateur/pension-planche.ts";
import { pensionnairesDepuis } from "../src/navigateur/pension.ts";
import { poserLesEngagements } from "../src/adaptateurs/navigateur/module-engagements.ts";

const g = globalThis as unknown as Record<string, unknown>;

//  L'ENCART « TON SAC ET TES AUTRES SUJETS » (23 décembre), monté par
//  le harnais du carnet : la réponse de la base et les noms d'objets
//  sont passés par le harnais, le reste est le vrai module.
g.wmPoserLesEngagements = async (
  sujetId: number,
  reponse: unknown,
  noms: Record<string, string>,
): Promise<boolean> =>
  (await poserLesEngagements({
    doc: document,
    sujetId,
    lire: () => Promise.resolve(reponse),
    nomsDObjets: (ids) =>
      Promise.resolve(
        new Map(ids.filter((i) => noms[i] !== undefined).map((i) => [i, noms[i]])),
      ),
  })) !== null;

g.wmPoserLeSommaire = (donnees: unknown): boolean => {
  const pose = poserLeSommaire({ doc: document, donnees });
  poserLaSuivante({ doc: document, donnees });
  return pose;
};

//  LE BOUTON DE THÈME EST MONTÉ PAR LE HARNAIS AUSSI. Mesurer une page
//  sans lui, c'est mesurer une page que personne ne verra : il ajoute
//  un bouton dans la barre, et le thème sombre passe par lui.
g.wmPoserLeTheme = (): boolean => poserLeTheme(document, new Preferences(new StockageLocal()));

//  LES PASSAGES MASQUÉS, pour `outils/annonces.mjs`. Même raison que
//  le sommaire : le harnais mesure le bouton POSÉ PAR LE MODULE, pas
//  un bouton que j'aurais recopié dans la page d'essai — et qui serait
//  resté juste même après que le module ait cessé de l'être.
g.wmPoserLesAvertissements = (): number => poserLesAvertissements(document);

//  LE PROFIL, pour `outils/profil.mjs` : même raison que les deux
//  au-dessus — le harnais mesure le balisage du module, pas une copie.
g.wmPoserLeProfil = (): boolean => poserLeProfil(document);

//  ── « OÙ J'EN SUIS », AVEC SA LECTURE SERVIE PAR LE HARNAIS ───────
//
//  Il n'en avait aucun, et ça s'est vu : ses deux sprites ont demandé
//  une adresse inexistante pendant deux semaines — « dans "où j'en
//  suis", les sprites des pokémons ne s'affichent pas », 3 décembre.
//
//  LE HARNAIS SERT LA RÉPONSE, comme pour « son jeu » : ce qu'on
//  mesure est le rendu du module, pas le réseau.
//  LE DÉCOR PASSE ENTIER, vignettes comprises : un harnais qui ne
//  pourrait pas les passer ne dirait jamais si les images du sac
//  s'affichent — c'est le harnais qui ment, pas le code qu'il mesure.
g.wmPoserLeRecap = (
  decor: { depot: string | null; vignettes?: unknown },
  reponse: unknown,
): Promise<boolean> =>
  poserLeRecap({
    doc: document,
    decor: decorDuDepot(decor),
    lire: () =>
      Promise.resolve(
        reponse as Parameters<typeof poserLeRecap>[0] extends { lire: () => Promise<infer T> }
          ? T
          : never,
      ),
  });

//  « SON JEU », pour `outils/profil.mjs`. Le harnais sert lui-même la
//  réponse de `carte_dresseur` et les deux fichiers de données : ce
//  qu'on mesure est le rendu, pas le réseau.
//  LE DÉCOR DES SPRITES EST CONSTRUIT PAR LA MÊME FONCTION QUE LA
//  PAGE, depuis `/data/sprites-couverture.json` que le harnais sert :
//  un décor écrit à la main ici mesurerait l'invention du harnais, et
//  c'est exactement comme ça que l'adresse `assets/pokemon/<id>.png`
//  a vécu des semaines sans que personne la voie.
/*  LE DÉCOR SE CONSTRUIT COMME DANS LA PAGE, pas à la main.

    `parIdentifiant` est une `Map`, et JSON n'en a pas : un décor
    recopié tel quel depuis le harnais arrivait en objet nu, et le
    module levait « carte.parIdentifiant.get is not a function ». Un
    harnais qui monte son décor autrement que la page ne mesure pas la
    page — c'est la leçon payée deux fois sur ce projet. */
function decorDuDepot(
  d: { depot: string | null; vignettes?: unknown },
): { depot: string | null; vignettes: CarteDesVignettes | null } {
  return { depot: d.depot, vignettes: lireLaCarteDesVignettes(d.vignettes ?? null) };
}

//  LA MARQUE DES MESSAGES À MOI, DANS LE TIROIR DU TCHAT.
//
//  Le harnais du messenger fabriquait `FAM-my-msg`, une classe que FAM
//  ne pose jamais dans la vue « sujet ». Il appelle maintenant la
//  VRAIE fonction, sur le VRAI balisage.
g.wmMarquerMesMessages = (numero: number): number => marquerMesMessages(document, numero);

//  LE CROCHET DU « NOUVEAU SUJET ». Le harnais pose un faux `FAM`
//  portant le sélecteur d'origine, appelle la vraie fonction, puis
//  vérifie que le sélecteur posé trouve VRAIMENT le lien de notre
//  gabarit. Une affectation qui réussit sans rien trouver ne prouve
//  rien.
// deno-lint-ignore no-explicit-any
g.wmBrancherLeNouveauSujet = (): boolean => brancherLeNouveauSujet(globalThis as any);

//  LE MODULE DU TIROIR, EN ENTIER. Le harnais n'appelait que la
//  marque des messages : l'état du bouton — la croix, et le fait
//  qu'il sorte de devant la barre de saisie — n'était mesuré nulle
//  part, alors que c'est la reprise du 3 décembre.
//  LE HARNAIS PASSE PAR LA PORTE, maintenant. Il appelait
//  `habillerLeMessenger` d'un côté et `marquerMesMessages` de l'autre,
//  et c'est pour ça qu'il n'a pas vu que la première n'appelait jamais
//  la seconde : il montait les deux lui-même.
g.wmHabillerLeMessenger = (numero?: number): void =>
  habillerLeMessenger(document, numero ?? null);

//  LA PLANCHE DES FOSSILES, et le formulaire de sa page de réponse.
//  Le harnais passe le sac et la liste : ce sont les deux seules
//  entrées du module, et les lui donner évite de monter un faux
//  Supabase pour mesurer une grille.
// deno-lint-ignore no-explicit-any
g.wmPoserLaPlanche = (fossiles: any, sac: any): number =>
  poserLaPlanche(document, lireLesFossiles(fossiles), sac, {
    //  LE HARNAIS SERT LES VRAIES IMAGES depuis le 7 décembre. Il
    //  servait une vignette de 1 × 1 à tout ce qui finit par `.png`,
    //  « c'est la boîte qu'on mesure, pas le dessin » — et c'est
    //  exactement ce qui a caché pendant une semaine que la planche
    //  n'avait AUCUNE image à poser.
    adresseDeFossile: (clef: string, quoi: "entier" | 1 | 2 | 3) =>
      `/img/fossiles/${clef}/${quoi}.png`,
  });

//  LE TABLEAU DES PENSIONNAIRES. Le harnais passe la liste et le
//  rythme : ce sont les deux seules entrées du module, et les lui
//  donner évite de monter un faux Supabase pour mesurer une grille.
//  `null` est une entrée valable — c'est la base qui n'a pas répondu.
// deno-lint-ignore no-explicit-any
g.wmPoserLaPension = (liste: any, rythme: any, mien: any = null): void => {
  //  UN SPRITE PAR ESPÈCE : le harnais sert une image minuscule, et
  //  c'est la boîte qu'on mesure, pas le dessin.
  const decor = {
    spriteDEspece: (id: number) => `/sprites/${id}.png`,
    adresseDeReponse: "/post?t=1028&mode=reply",
  };
  /*  LE TROISIÈME ARGUMENT EST FACULTATIF : sans lui, la table des
      reprises est vide et la liste s'affiche comme la voit un
      visiteur. Avec, on mesure les boutons posés sur les lignes.  */
  poserLeTableau(
    document,
    liste === null ? null : pensionnairesDepuis(liste),
    rythme,
    decor,
    mien === null ? null : reprisesDuLecteur(lireMaPension(mien), decor),
  );
};

/*  LA PLANCHE DE DÉPÔT ET LES BOUTONS DE REPRISE, pour
    `outils/pension.mjs`. Même raison que le tableau : le harnais
    mesure le balisage DU MODULE, pas une copie que j'aurais écrite
    dans la page d'essai — et qui serait restée juste après que le
    module ait cessé de l'être.

    LA RÉPONSE DE `ma_pension` PASSE BRUTE, par `lireMaPension` : c'est
    la vraie porte d'entrée, validation comprise. Un harnais qui lui
    donnerait un objet déjà propre ne mesurerait pas ce qui arrive
    vraiment de la base. */
// deno-lint-ignore no-explicit-any
g.wmPoserLaPlancheDePension = (brut: any, connecte: boolean): void => {
  const ma = lireMaPension(brut);
  const decor = {
    spriteDEspece: (id: number) => `/sprites/${id}.png`,
    adresseDeReponse: "/post?t=1028&mode=reply",
  };
  const noms: Record<number, string> = { 25: "Pikachu", 359: "Absol", 345: "Lilia" };
  const nom = (id: number) => noms[id] ?? null;
  poserLaPlancheDeDepot(document, ma, decor, nom, connecte);
  poserLaReprise(document, ma, connecte);
};

/*  LES ŒUFS SOUS LA PLANCHE (22 décembre), avec la réponse brute de
    `mes_oeufs`, comme la planche reçoit celle de `ma_pension`. */
// deno-lint-ignore no-explicit-any
g.wmPoserLesOeufsALaPension = (brut: any, connecte: boolean): void => {
  const decor = {
    spriteDEspece: (id: number) => `/sprites/${id}.png`,
    adresseDeReponse: "/post?t=1028&mode=reply",
  };
  const especes: Record<number, string> = { 25: "Pikachu" };
  const zones: Record<number, string> = { 9: "Forêt Marécageuse" };
  poserLesOeufsALaPension(
    document,
    lireMesOeufs(brut),
    {
      zone: (id) => zones[id] ?? null,
      espece: (id) => especes[id] ?? null,
    },
    decor,
    connecte,
  );
};

/*  L'ENCART D'UN MESSAGE DE DÉPÔT (18 décembre).

    `masquerLesMarqueurs` D'ABORD, comme dans la vraie page : le module
    attend un `<span class="wm-marqueur" hidden>` et pas un nœud de
    texte. Un harnais qui lui donnerait le marqueur en clair mesurerait
    un chemin que personne n'emprunte. */
g.wmDessinerLesDepots = (): number => dessinerLesDepots(dependancesDePension());

/*  L'ENCART D'UN MESSAGE DE REPRISE : mêmes dépendances, même dessin,
    autre marqueur. Si les deux divergeaient un jour, le harnais le
    dirait, parce qu'il les mesure côte à côte. */
g.wmDessinerLesReprises = (): number => dessinerLesReprises(dependancesDePension());

function dependancesDePension(): {
  doc: Document;
  nomDEspece: (id: number) => string | null;
  spriteDe: (id: number) => string;
} {
  masquerLesMarqueurs(document);
  const noms: Record<number, string> = { 359: "Absol", 408: "Kranidos" };
  return {
    doc: document,
    nomDEspece: (id: number) => noms[id] ?? null,
    spriteDe: (id: number) => `/sprites/${id}.png`,
  };
}

// deno-lint-ignore no-explicit-any
g.wmRemplirLaReponse = (fossiles: any): boolean =>
  remplirLaReponse(document, lireLesFossiles(fossiles), (texte: string) => {
    const zone = document.querySelector<HTMLTextAreaElement>("#text_editor_textarea");
    if (zone === null) return false;
    const dedans = zone.value.trim();
    zone.value = dedans === "" ? texte : `${dedans}\n\n${texte}`;
    return true;
  });

//  LE MODULE DE BILAN, POSÉ AU-DESSUS DU PREMIER MESSAGE.
//
//  « c'est ici que je voulais tous les sprites » — 3 décembre. Un
//  module que personne ne peut photographier est un module qui ment :
//  celui-ci n'avait aucun harnais, et c'est pour ça que ses sprites
//  manquaient depuis le début sans que rien ne le dise.
//
//  LE HARNAIS SERT LES LIGNES ET LES NOMS, comme pour le
//  récapitulatif : ce qu'on mesure est le rendu, pas le réseau.
g.wmPoserLeBilan = (
  decor: { depot: string | null; vignettes?: unknown },
  lignes: unknown,
  especes: Record<string, string>,
  objets: Record<string, string>,
): Promise<boolean> =>
  poserLeBilan({
    doc: document,
    decor: decorDuDepot(decor),
    registre: {
      lignesDuSujet: () => Promise.resolve(lignes),
      nomsDObjets: () =>
        Promise.resolve(
          new Map(Object.entries(objets).map(([k, v]) => [Number(k), v])),
        ),
    },
    catalogue: {
      zones: () => Promise.resolve([]),
      nomEspece: (id: number) => Promise.resolve(especes[String(id)] ?? null),
    },
  });

g.wmPoserSonJeu = async (url: string, cle: string): Promise<boolean> =>
  poserSonJeu(
    document,
    { url, clePubliable: cle },
    "/data/",
    await decorDesSprites("/data/", "/", STYLE_PAR_DEFAUT),
  );

//  SES SUJETS, DEPUIS SON PROFIL (0210), pour `outils/profil.mjs`.
g.wmPoserLesPortes = (url: string, cle: string): Promise<boolean> =>
  poserLesPortes(document, { url, clePubliable: cle });

//  L'INFOBULLE, pour `outils/petites-pieces.mjs`. Le harnais sert
//  lui-même la réponse de `infobulles` : ce qu'on mesure est le
//  module — un observateur, une bulle insérée après coup, une phrase
//  écrite dedans — et pas le réseau.
g.poserLInfobulle = (r: ReglagesDInfobulle): () => void => poserLInfobulle(r);

//  LE FORMULAIRE DU PRÉ-LIEN, pour `outils/pre-liens.mjs`. Le harnais
//  sert son propre brouillon : ce qu'on mesure est le formulaire — ce
//  qu'il écrit, ce qu'il relit, et le moment où il s'arrête — pas
//  l'éditeur de Forumactif.
g.poserLePreLien = (r: DependancesDuPreLien): boolean => poserLePreLien(r);

//  LE RÉPERTOIRE DE t28, pour `outils/pre-liens.mjs` : les pages du
//  forum sont servies par le harnais, tout le reste est le vrai code.
// deno-lint-ignore no-explicit-any
g.wmPoserLesPreLiens = async (donnees: any): Promise<unknown> => {
  const forumId = forumDuRepertoire(document);
  if (forumId === null) return null;
  const lues: string[] = [];
  const membres = await lireLesPreLiens(
    forumId,
    async (adresse) => {
      lues.push(adresse);
      const r = await fetch(adresse);
      if (!r.ok) throw new Error(String(r.status));
      return await r.text();
    },
    memoireDeSession(sessionStorage, Date.now),
  ).catch(() => null);
  poserLeRepertoireDesPreLiens({
    doc: document,
    membres,
    //  `donnees.roles` : la réponse brute de `les_roles()` (0201).
    staff: avecLesRoles(preLiensDuStaff(donnees), rolesDepuis(donnees.roles)),
    photo: (slug) => `/img/arenes/${slug}.jpg`,
  });
  return lues;
};

/*  LES POSTES DE t1002 (29 décembre), pour `outils/pre-liens.mjs` :
    la réponse brute de `les_roles()`. */
g.wmPoserLesPostes = (brut: unknown, arenes?: unknown): number =>
  poserLesPostesDesRoles(document, rolesDepuis(brut), arenesDepuis(arenes));

/*  LES DEMANDES DE RP (23 décembre), pour `outils/demandes-de-rp.mjs` :
    la réponse brute de `rp_demandes_du_sujet`, par sa vraie porte. Les
    gestes et la lecture d'un sujet passent par des globales que le banc
    pose, pour qu'il voie ce qui est demandé. */
g.wmPoserLesDemandes = (
  // deno-lint-ignore no-explicit-any
  brut: any,
  moi: number | null,
  maintenant: number,
  avatar: string | null,
): boolean => {
  masquerLesMarqueurs(document);
  const brouillon = BrouillonForumactif.surLaPage(document);
  const formulaire = brouillon !== null && moi !== null &&
    poserLeFormulaireDeDemande({
      doc: document,
      brouillon,
      avatar,
      lireLeSujet: (id) =>
        (g.wmLireLeSujet as (
          id: number,
        ) => Promise<{ titre: string; lieu: string; adresse: string } | null>)(id),
    });
  return poserLeTableauDesDemandes({
    doc: document,
    cartes: lireLeTableau(brut),
    moi,
    maintenant,
    formulaire,
    geste: (messageId, geste) =>
      (g.wmGeste as (m: number, x: "trouve" | "retire") => Promise<boolean>)(messageId, geste),
  });
};

/*  L'ÉCHANGE MIRACLE (23 décembre), pour `outils/miracle.mjs` : la
    réponse brute de `mon_miracle`, par sa vraie porte. Rend le nombre
    de cartes posées dans les messages. */
// deno-lint-ignore no-explicit-any
g.wmPoserLeMiracle = (mien: any, moi: number | null, especes: any): number => {
  masquerLesMarqueurs(document);
  const d = {
    doc: document,
    mien: lireMonMiracle(mien),
    moi,
    brouillon: BrouillonForumactif.surLaPage(document),
    especes: new Map<number, string>(especes),
    spriteDe: (id: number) => `/sprites/${id}.png`,
  };
  poserLeGuichetDuMiracle(d);
  return dessinerLesDemandesDeMiracle(d);
};

/*  LE REFUGE (23 décembre), pour `outils/refuge.mjs` : les réponses
    brutes de `refuge_du_mois` et `mon_refuge`, par leur vraie porte.
    Rend le nombre de cartes posées dans les messages. */
// deno-lint-ignore no-explicit-any
g.wmPoserLeRefuge = (refuge: any, mien: any, moi: number | null, especes: any): number => {
  masquerLesMarqueurs(document);
  const d = {
    doc: document,
    refuge: lireLeRefuge(refuge),
    mien: lireMonRefuge(mien),
    moi,
    brouillon: BrouillonForumactif.surLaPage(document),
    especes: new Map<number, string>(especes),
    spriteDe: (id: number) => `/sprites/${id}.png`,
  };
  poserLeGuichetDuRefuge(d);
  return dessinerLesDemandesDuRefuge(d);
};

/*  LE MARCHÉ (23 décembre), pour `outils/marche.mjs` : les réponses
    brutes de `marche_du_sujet` et `mon_marche`, par leur vraie porte. */
// deno-lint-ignore no-explicit-any
g.wmPoserLeMarche = (brut: any, mien: any, moi: number | null, especes: any): number => {
  masquerLesMarqueurs(document);
  const d = {
    doc: document,
    etat: lireLeMarche(brut),
    mien: lireMonMarche(mien),
    moi,
    brouillon: BrouillonForumactif.surLaPage(document),
    especes: new Map<number, string>(especes),
    spriteDe: (id: number) => `/sprites/${id}.png`,
  };
  poserLeTableauDuMarche(d);
  return dessinerLesTrocs(d);
};

/*  LA BARRE DU BAS, LE TIROIR ET LES REPLIS (26 décembre), dans l'ordre
    où `js/annexes.ts` et `js/wild-mystery.ts` les posent. */
g.wmPoserLeTelephone = (lieu: "forum" | "annexe" | "carnet") => ({
  barre: poserLaBarreDuBas(document, lieu),
  replis: poserLesReplis(document),
  listes: poserLaRechercheDeBoutique(document),
});

/*  LA RECHERCHE DANS LES ANNEXES (28 décembre) : les pages arrivent par
    `fetch`, comme sur le forum, et le banc les sert. */
g.wmPoserLesCopies = (): number => poserLesCopies(document);

g.wmPoserLaRechercheDesAnnexes = (donnees: unknown): boolean => {
  poserLesSousOnglets(document);
  return poserLaRechercheDesAnnexes({
    doc: document,
    donnees,
    lire: async (adresse) => {
      const r = await fetch(adresse);
      if (!r.ok) throw new Error(String(r.status));
      return await r.text();
    },
  });
};
g.wmAllerAuPassage = (ancre: string): boolean => allerAuPassage(document, ancre);
/*  Chaque bloc lu dans la page servie doit se retrouver dans la page
    affichée, onglets posés : rend ceux qu'on n'atteint pas. */
g.wmBlocsPerdus = async (): Promise<readonly string[]> => {
  const servie = new DOMParser().parseFromString(
    await (await fetch(location.pathname)).text(),
    "text/html",
  );
  const blocs = lireLesBlocs(servie);
  const perdus = blocs.filter((b) => {
    const ok = allerAuPassage(
      document,
      ancreDe(b, { mots: "", mode: "tous", sans: "", titresSeuls: false, dans: "" }),
    );
    const cible = document.activeElement;
    const y = cible?.getBoundingClientRect().top ?? -1;
    return !ok || cible?.classList.contains("wm-passage") !== true || y < 0 || y > innerHeight;
  });
  return [`${blocs.length}`, ...perdus.map((b) => b.titre)];
};
