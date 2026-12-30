/// <reference lib="dom" />
// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/ecrire.ts
//
//  COUVERT PAR : outils/carnet.mjs — les trois places, l'enregistrement
//  différé, le filet local, le compteur, les outils, le focus, la
//  session et l'envoi par le formulaire natif.
//
//  Note de code `385:1005`. Ce fichier est l'adaptateur : il tient le
//  DOM, le réseau et le temps. Tout ce qui se calcule est dans
//  `src/navigateur/brouillon.ts`, qui est pur et mesuré à part.
//
//  ── LA PREMIÈRE ÉCRITURE DU PROJET, ET CE QU'ELLE CHANGE ────────────
//
//  Jusqu'ici le carnet appelait UNE fonction `security definer` et
//  peignait le résultat. Ici on écrit dans une table, par PostgREST,
//  avec le jeton du joueur. Ce n'est plus une fonction qui décide ce
//  qu'on touche : c'est la RLS de la `0032`. Le navigateur peut donc
//  demander n'importe quoi — il n'obtiendra que ses propres lignes, et
//  c'est mesuré côté base (`garanties.sql`, treize assertions).
//
//  ── LE FILET LOCAL N'EST PAS UNE SAUVEGARDE ─────────────────────────
//
//  « Le texte part aussi dans localStorage à chaque frappe : si le
//  réseau lâche, rien n'est perdu au rechargement. » C'est un filet,
//  pas une source : au chargement, la base fait foi, et le texte local
//  n'est proposé que s'il est PLUS RÉCENT que ce que la base rend. Sans
//  cette comparaison, écrire depuis un second appareil ferait ressurgir
//  un vieux texte oublié dans le navigateur du premier.
// ════════════════════════════════════════════════════════════════════

import { enTeteDuMembre } from "./auth-supabase.ts";
import type { ConfigSupabase } from "./registre.ts";
import { atelierDe, poserLAtelier } from "./atelier.ts";
import { poserLaMiseEnPage, type VoletDeMiseEnPage } from "./mise-en-page.ts";
import { noterUnSprint, poserLesStats } from "./stats-d-ecriture.ts";
import { type Chat, poserLeChat, type SprintRejoint } from "./atelier-chat.ts";
import { habiller, lireUneMiseEnPage, type MiseEnPage } from "../../navigateur/mise-en-page.ts";
import {
  adresseDuSujet,
  FAMILLE_ZONE,
  sujetDeLAdresse,
} from "../../navigateur/tableau-des-rp.ts";
import { actionDuBrouillon, basculer, sansAction } from "../../navigateur/redaction.ts";
import {
  adresseDeDepart,
  avantLeDepartEnSecondes,
  CLEF_PASSATION,
  compterLesMots,
  demarrer,
  type Destination,
  destinationsDepuis,
  direLaDestination,
  direLeTemps,
  direLObjectif,
  DUREES,
  ecrirePassation,
  etatDeLaSession,
  familleOuVaLeTexte,
  famillesDe,
  jusquALHeureRonde,
  lireUnObjectif,
  motsDeLaSession,
  OPTIONS_DU_CARNET,
  partDeLObjectif,
  PORTEES,
  PORTEES_ECRITES,
  programmerUneSession,
  restantEnSecondes,
  type Session,
} from "../../navigateur/brouillon.ts";

export type Brouillon = {
  place: number;
  sujet_id: number | null;
  //  OÙ IRA UN BROUILLON QUI N'A PAS ENCORE DE SUJET (0093). Nul = pas
  //  encore choisi, et le formulaire part sur le forum de départ.
  forum_id: number | null;
  titre: string;
  corps: string;
  mots: number;
  modifie_le: string;
  //  LA MISE EN PAGE DU BROUILLON (0186). `undefined` : la base n'a pas
  //  encore la colonne, et on ne l'envoie pas — PostgREST refuserait
  //  tout le corps pour une colonne inconnue.
  mise_en_page?: MiseEnPage | null;
};

export const PLACES = [1, 2, 3] as const;
export const ATTENTE_MS = 2000;
const CLEF_LOCALE = "wm.carnet.brouillon";

// ── le réseau ──────────────────────────────────────────────────────

/** PostgREST, pas une fonction : c'est la RLS qui filtre.
 *
 *  ON NE DEMANDE PAS `joueur_id = …` : la politique de lecture ne rend
 *  déjà que les siens. Ajouter le filtre donnerait l'illusion que c'est
 *  lui qui protège, et le jour où quelqu'un l'enlève pour déboguer, la
 *  protection partirait avec. */
export async function lireLesBrouillons(
  acces: ConfigSupabase,
  jeton: string,
): Promise<Brouillon[] | null> {
  const r = await fetch(`${acces.url}/rest/v1/brouillon?select=*&order=place`, {
    credentials: "omit",
    headers: {
      apikey: acces.clePubliable,
      Authorization: `Bearer ${jeton}`,
      ...enTeteDuMembre(),
      Accept: "application/json",
    },
  }).catch(() => null);
  if (r === null || !r.ok) {
    console.error("wm/ecrire : les brouillons n'ont pas pu être lus —", r?.status);
    return null;
  }
  const brut = await r.json().catch(() => null);
  if (!Array.isArray(brut)) return null;
  //  `forum_id` EST NORMALISÉ ICI, et ce n'est pas de la coquetterie :
  //  tant que la 0093 n'est pas passée, la colonne n'existe pas et la
  //  ligne revient sans elle. `undefined` traverserait jusqu'à l'écran
  //  et on lirait « le forum undefined ».
  return (brut as Partial<Brouillon>[]).map((b) => ({
    ...b,
    forum_id: typeof b.forum_id === "number" ? b.forum_id : null,
    mise_en_page: "mise_en_page" in b ? lireUneMiseEnPage(b.mise_en_page) : undefined,
  })) as Brouillon[];
}

/** Écrit une place, en créant la ligne si elle n'existe pas.
 *
 *  `resolution=merge-duplicates` est l'`upsert` de PostgREST : la clé
 *  primaire est (joueur_id, place), donc la même place se réécrit au
 *  lieu de lever un conflit. `joueur_id` doit être posé à l'insertion —
 *  la politique d'écriture vérifie qu'il est bien l'un des siens. */
export async function ecrireLeBrouillon(
  acces: ConfigSupabase,
  jeton: string,
  joueurId: string,
  b: Brouillon,
): Promise<boolean> {
  const r = await fetch(`${acces.url}/rest/v1/brouillon`, {
    method: "POST",
    credentials: "omit",
    headers: {
      apikey: acces.clePubliable,
      Authorization: `Bearer ${jeton}`,
      ...enTeteDuMembre(),
      "Content-Type": "application/json",
      Prefer: "resolution=merge-duplicates,return=minimal",
    },
    //  `forum_id` N'EST ENVOYÉ QUE S'IL VAUT QUELQUE CHOSE, et c'est
    //  une question de déploiement : le script part en ligne d'un
    //  `git push`, les migrations se passent à la main. Entre les deux,
    //  la colonne n'existe pas encore — et PostgREST refuse TOUT le
    //  corps pour une colonne inconnue. Un joueur perdrait ses
    //  brouillons entiers pour un champ qu'il n'a pas rempli.
    body: JSON.stringify({
      joueur_id: joueurId,
      place: b.place,
      sujet_id: b.sujet_id,
      ...(b.forum_id === null ? {} : { forum_id: b.forum_id }),
      ...(b.mise_en_page === undefined ? {} : { mise_en_page: b.mise_en_page }),
      titre: b.titre,
      corps: b.corps,
      mots: b.mots,
      modifie_le: new Date().toISOString(),
    }),
  }).catch(() => null);
  if (r === null || !r.ok) {
    console.error("wm/ecrire : l'enregistrement a échoué —", r?.status);
    return false;
  }
  return true;
}

/** Efface un brouillon. La RLS de la 0032 borne à ses propres lignes. */
export async function effacerLeBrouillon(
  acces: ConfigSupabase,
  jeton: string,
  place: number,
): Promise<boolean> {
  const r = await fetch(`${acces.url}/rest/v1/brouillon?place=eq.${place}`, {
    method: "DELETE",
    credentials: "omit",
    headers: {
      apikey: acces.clePubliable,
      Authorization: `Bearer ${jeton}`,
      ...enTeteDuMembre(),
      Prefer: "return=minimal",
    },
  }).catch(() => null);
  return r !== null && r.ok;
}

// ── où ça part : les destinations et mes RP ────────────────────────

/** Les endroits où un nouveau sujet peut aller, lus des deux fichiers
 *  de données.
 *
 *  SANS RACINE, LA LISTE EST VIDE, et l'écran le dit : le choix du
 *  forum disparaît, le reste de l'onglet marche. C'est la même règle
 *  que le tag de lieu dans « Mes RP ». */
export async function lireLesDestinations(
  racine: string | null | undefined,
): Promise<readonly Destination[]> {
  if (racine === undefined || racine === null || racine === "") return [];
  const lire = async (nom: string): Promise<unknown> => {
    const r = await fetch(`${racine}${nom}`, { credentials: "omit" }).catch(() => null);
    if (r === null || !r.ok) return null;
    return await r.json().catch(() => null);
  };
  const [carte, forums] = await Promise.all([
    lire("carte.json"),
    lire("forums.json"),
  ]);
  return destinationsDepuis(carte, forums);
}

/** Juste de quoi proposer un de ses RP : le sujet, et son titre. */
export type MonRp = {
  readonly sujetId: number;
  readonly titre: string;
  /** Le forum du sujet, quand la relève le connaît. Il décide si les
   *  options de zone ont un sens pour ce RP. */
  readonly forumId: number | null;
  /** Qui a écrit en dernier, quand la relève l'a vu : « à répondre »
   *  quand ce n'est pas moi. */
  readonly dernierAuteur?: string | null;
};

/** Mes RP, les plus récents d'abord.
 *
 *  LA MÊME TABLE QUE « MES RP », mais PAS LA MÊME REQUÊTE : ici on ne
 *  veut que deux colonnes et les vingt derniers, pas les participants,
 *  les colonnes et les invités. Demander le tableau entier pour
 *  remplir un menu ferait descendre quatre tables pour deux mots.
 *
 *  LES CLÔTURÉS SONT ÉCARTÉS : on ne répond pas dans un RP fini. */
export async function lireMesRp(
  acces: ConfigSupabase,
  jeton: string,
): Promise<readonly MonRp[]> {
  const r = await fetch(
    `${acces.url}/rest/v1/rp?select=sujet_id,titre,etat,forum_id,dernier_auteur` +
      `&etat=neq.cloture&order=dernier_le.desc.nullslast&limit=20`,
    {
      credentials: "omit",
      headers: {
        apikey: acces.clePubliable,
        Authorization: `Bearer ${jeton}`,
        ...enTeteDuMembre(),
        Accept: "application/json",
      },
    },
  ).catch(() => null);
  if (r === null || !r.ok) {
    console.error("wm/ecrire : mes RP n'ont pas pu être lus —", r?.status);
    return [];
  }
  const brut = await r.json().catch(() => null);
  if (!Array.isArray(brut)) return [];
  return brut
    .filter((
      l,
    ): l is { sujet_id: number; titre: unknown; forum_id: unknown; dernier_auteur?: unknown } =>
      typeof (l as { sujet_id?: unknown }).sujet_id === "number"
    )
    .map((l) => ({
      sujetId: l.sujet_id,
      forumId: typeof l.forum_id === "number" ? l.forum_id : null,
      dernierAuteur: typeof l.dernier_auteur === "string" && l.dernier_auteur !== ""
        ? l.dernier_auteur
        : null,
      //  UN TITRE VIDE EST UN CAS NORMAL : la relève n'a pas encore vu
      //  passer le sujet. On montre son numéro, qui est toujours vrai.
      titre: typeof l.titre === "string" && l.titre !== "" ? l.titre : `Sujet ${l.sujet_id}`,
    }));
}

// ── les objectifs et le journal (0092) ─────────────────────────────

export type MonEcriture = {
  readonly mots: Readonly<Record<string, number>>;
  readonly rp: Readonly<Record<string, number>>;
  readonly objectifs: Readonly<Record<string, number>>;
};

const VIDE: MonEcriture = { mots: {}, rp: {}, objectifs: {} };

/** Les mots et les RP du jour, de la semaine et du mois, plus les
 *  objectifs posés. Une fonction, et pas trois requêtes : c'est un bloc
 *  qu'on regarde une seconde. */
export async function lireMonEcriture(
  acces: ConfigSupabase,
  jeton: string,
): Promise<MonEcriture | null> {
  const r = await fetch(`${acces.url}/rest/v1/rpc/mon_ecriture`, {
    method: "POST",
    credentials: "omit",
    headers: {
      apikey: acces.clePubliable,
      Authorization: `Bearer ${jeton}`,
      ...enTeteDuMembre(),
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: "{}",
  }).catch(() => null);
  if (r === null || !r.ok) {
    console.error("wm/ecrire : l'écriture n'a pas pu être lue —", r?.status);
    return null;
  }
  const brut = await r.json().catch(() => null) as Partial<MonEcriture> | null;
  if (brut === null || typeof brut !== "object") return VIDE;
  return {
    mots: brut.mots ?? {},
    rp: brut.rp ?? {},
    objectifs: brut.objectifs ?? {},
  };
}

/** Pose un objectif, ou l'enlève si le compte est à zéro.
 *
 *  ZÉRO EFFACE : c'est le geste évident pour « je n'en veux plus », et
 *  une ligne absente est plus honnête qu'une ligne à zéro — l'écran
 *  dirait sinon « 0 / 0 mots ». */
export async function poserUnObjectif(
  acces: ConfigSupabase,
  jeton: string,
  joueurId: string,
  portee: string,
  mots: number,
): Promise<boolean> {
  const tete = {
    apikey: acces.clePubliable,
    Authorization: `Bearer ${jeton}`,
    ...enTeteDuMembre(),
    "Content-Type": "application/json",
    Prefer: "resolution=merge-duplicates,return=minimal",
  };
  const r = mots > 0
    ? await fetch(`${acces.url}/rest/v1/objectif_de_mots`, {
      method: "POST",
      credentials: "omit",
      headers: tete,
      body: JSON.stringify({ joueur_id: joueurId, portee, mots }),
    }).catch(() => null)
    : await fetch(
      `${acces.url}/rest/v1/objectif_de_mots?portee=eq.${portee}`,
      { method: "DELETE", credentials: "omit", headers: tete },
    ).catch(() => null);
  if (r === null || !r.ok) {
    console.error("wm/ecrire : l'objectif n'a pas pu être posé —", r?.status);
    return false;
  }
  return true;
}

/** Note une écriture dans le journal.
 *
 *  LA DATE N'EST PAS ENVOYÉE : la colonne a son défaut et le navigateur
 *  n'a pas le droit de l'écrire (0092), sinon un objectif de la semaine
 *  se gagnerait en changeant une heure. */
export async function noterUneEcriture(
  acces: ConfigSupabase,
  jeton: string,
  joueurId: string,
  mots: number,
  sujetId: number | null,
): Promise<boolean> {
  if (mots <= 0) return false;
  const r = await fetch(`${acces.url}/rest/v1/ecriture`, {
    method: "POST",
    credentials: "omit",
    headers: {
      apikey: acces.clePubliable,
      Authorization: `Bearer ${jeton}`,
      ...enTeteDuMembre(),
      "Content-Type": "application/json",
      Prefer: "return=minimal",
    },
    body: JSON.stringify({
      joueur_id: joueurId,
      mots,
      sujet_id: sujetId,
    }),
  }).catch(() => null);
  if (r === null || !r.ok) {
    console.error("wm/ecrire : l'écriture n'a pas pu être notée —", r?.status);
    return false;
  }
  return true;
}

// ── le filet local ─────────────────────────────────────────────────

type Local = { place: number; corps: string; quand: number };

export function garderEnLocal(place: number, corps: string): void {
  try {
    localStorage.setItem(
      CLEF_LOCALE,
      JSON.stringify({ place, corps, quand: Date.now() } satisfies Local),
    );
  } catch { /* navigation privée : le filet n'existe pas, le reste marche */ }
}

export function lireLeLocal(): Local | null {
  try {
    const brut = localStorage.getItem(CLEF_LOCALE);
    if (brut === null) return null;
    const lu = JSON.parse(brut) as Partial<Local>;
    if (typeof lu?.corps !== "string" || typeof lu?.place !== "number") return null;
    if (typeof lu?.quand !== "number") return null;
    return { place: lu.place, corps: lu.corps, quand: lu.quand };
  } catch {
    return null;
  }
}

/** Le texte local l'emporte seulement s'il est PLUS RÉCENT que la base.
 *
 *  Sans cette comparaison, quelqu'un qui écrit depuis son téléphone puis
 *  rouvre son ordinateur verrait ressurgir le texte d'avant — et
 *  l'enregistrement automatique l'écraserait dans la base deux secondes
 *  plus tard. Un filet qui mange le travail n'est pas un filet. */
export function texteARetenir(b: Brouillon, local: Local | null): string {
  if (local === null || local.place !== b.place) return b.corps;
  const enBase = Date.parse(b.modifie_le);
  if (!Number.isFinite(enBase)) return local.corps;
  return local.quand > enBase ? local.corps : b.corps;
}

/** Le dernier message d'un sujet, lu sur le forum lui-même.
 *
 *  PAS UNE FONCTION DE LA BASE : ce message n'est pas chez nous. La
 *  table `rp` que la relève remplira le portera un jour (tâche 9) ;
 *  d'ici là, la page est servie par forumactif.com et peut donc
 *  demander n'importe quelle page du forum en même origine — c'est déjà
 *  comme ça qu'on lit `_userdata`.
 *
 *  ON NE REND QUE DU TEXTE, et c'est délibéré : coller le HTML d'un
 *  message dans la page du carnet y ferait entrer les images, les
 *  scripts et la mise en forme de quelqu'un d'autre. On relit pour se
 *  souvenir de ce qui s'est passé, pas pour l'admirer.
 *
 *  `null` si quoi que ce soit manque. Le tiroir est un confort : il ne
 *  doit jamais empêcher d'écrire. */
export async function dernierMessageDuSujet(
  sujetId: number,
  demander: (a: string) => Promise<string> = (a) =>
    fetch(a, { credentials: "same-origin" }).then((x) => x.text()),
): Promise<string | null> {
  const code = await demander(adresseDuSujet(sujetId)).catch(() => null);
  if (code === null) return null;
  return dernierMessageDansLaPage(code);
}

/** La partie pure : le texte du dernier message d'une page de sujet. */
export function dernierMessageDansLaPage(code: string): string | null {
  const doc = new DOMParser().parseFromString(code, "text/html");
  const corps = doc.querySelectorAll(".post .postbody .content, .post .entry-content");
  const dernier = corps[corps.length - 1];
  if (dernier === undefined) return null;
  const texte = (dernier.textContent ?? "").replace(/\s+/g, " ").trim();
  if (texte === "") return null;
  return texte.length > 1200 ? texte.slice(0, 1200) + "…" : texte;
}

// ── l'écran ────────────────────────────────────────────────────────

type Pieces = {
  corps: HTMLTextAreaElement;
  mots: HTMLElement;
  etat: HTMLElement;
  sujet: HTMLElement;
  outils: HTMLElement;
  places: HTMLElement;
  durees: HTMLElement;
  enCours: HTMLElement;
  departs: HTMLElement;
  dans: HTMLInputElement;
  arreter: HTMLElement;
  chrono: HTMLElement;
  chronoTemps: HTMLElement;
  chronoVoir: HTMLElement;
  focus: HTMLElement;
  envoyer: HTMLElement;
  relire: HTMLElement;
  tiroir: HTMLElement;
  tiroirTete: HTMLElement;
  tiroirCorps: HTMLElement;
  jauges: HTMLElement;
  ouDit: HTMLElement;
  options: HTMLElement;
  actions: HTMLElement;
  actionsDit: HTMLElement;
  forum: HTMLSelectElement;
  titre: HTMLInputElement;
  monRp: HTMLSelectElement;
  lien: HTMLInputElement;
  section: HTMLElement;
};

function pieces(doc: Document): Pieces | null {
  const q = <T extends HTMLElement>(s: string) => doc.querySelector<T>(s);
  const p = {
    corps: q<HTMLTextAreaElement>("[data-wm-ecrire-corps]"),
    mots: q("[data-wm-ecrire-mots]"),
    etat: q("[data-wm-ecrire-etat]"),
    sujet: q("[data-wm-ecrire-sujet]"),
    outils: q("[data-wm-ecrire-outils]"),
    places: q("[data-wm-ecrire-places]"),
    durees: q("[data-wm-ecrire-durees]"),
    enCours: q("[data-wm-ecrire-en-cours]"),
    departs: q("[data-wm-ecrire-departs]"),
    dans: q<HTMLInputElement>("[data-wm-ecrire-dans]"),
    arreter: q("[data-wm-ecrire-arreter]"),
    chrono: q("[data-wm-ecrire-chrono]"),
    chronoTemps: q("[data-wm-ecrire-chrono-temps]"),
    chronoVoir: q("[data-wm-ecrire-chrono-voir]"),
    focus: q("[data-wm-ecrire-focus]"),
    envoyer: q("[data-wm-ecrire-envoyer]"),
    relire: q("[data-wm-ecrire-relire]"),
    tiroir: q("[data-wm-ecrire-tiroir]"),
    tiroirTete: q("[data-wm-ecrire-tiroir-tete]"),
    tiroirCorps: q("[data-wm-ecrire-tiroir-corps]"),
    jauges: q("[data-wm-ecrire-jauges]"),
    ouDit: q("[data-wm-ecrire-ou-dit]"),
    options: q("[data-wm-ecrire-options]"),
    actions: q("[data-wm-ecrire-actions]"),
    actionsDit: q("[data-wm-ecrire-actions-dit]"),
    forum: q<HTMLSelectElement>("[data-wm-ecrire-forum]"),
    titre: q<HTMLInputElement>("[data-wm-ecrire-titre]"),
    monRp: q<HTMLSelectElement>("[data-wm-ecrire-mon-rp]"),
    lien: q<HTMLInputElement>("[data-wm-ecrire-lien]"),
    section: q('[data-wm-carnet-page="ecrire"]'),
  };
  //  UNE PIÈCE MANQUANTE ARRÊTE TOUT, ET LE DIT. C'est la leçon du
  //  3 novembre : une page plus vieille que le script laissait un écran
  //  muet, et on cherchait la panne ailleurs.
  for (const [nom, e] of Object.entries(p)) {
    if (e === null) {
      console.error("wm/ecrire : la page n'a pas", nom);
      return null;
    }
  }
  return p as Pieces;
}

/** Le texte d'un brouillon dans la liste des trois places. */
export function ditDeLaPlace(b: Brouillon | undefined): string {
  if (b === undefined) return "Place libre";
  if (b.titre !== "") return b.titre;
  if (b.sujet_id !== null) return `Sujet ${b.sujet_id}`;
  return "Sans sujet";
}

// ── LE BLOC DES OBJECTIFS ──────────────────────────────────────────
//
//  « Ce serait bien d'avoir des objectifs de mots si on veut en
//  rajouter pour ce rp, pour ce jour, pour cette semaine ou ce
//  mois-ci. Avec des stats aussi de nombre de mots, de rps écrits dans
//  le jour, la semaine, le mois. » — 1er décembre.
//
//  QUATRE LIGNES, ET LES CHIFFRES AVANT LES OBJECTIFS. Les trois
//  périodes se lisent même sans objectif posé — c'est la statistique
//  qu'elle demande, et elle vaut seule. L'objectif, quand il existe,
//  ajoute une barre et une comparaison.
//
//  « CE RP » NE VIENT PAS DU JOURNAL mais du compteur de l'éditeur :
//  c'est le texte en cours, pas ce qui est parti. Le journal ne sait
//  rien du brouillon ouvert.

function brancherLesObjectifs(
  r: Reglages,
  p: Pieces,
  motsDuTexte: () => number,
): {
  readonly relire: () => Promise<void>;
  readonly repeindre: () => void;
  readonly rafraichirLeRp: () => void;
} {
  let etat: MonEcriture = VIDE;

  const ligne = (portee: string): HTMLElement => {
    const estLeRp = portee === "rp";
    const faits = estLeRp ? motsDuTexte() : etat.mots[portee] ?? 0;
    const cible = etat.objectifs[portee] ?? null;

    const li = r.doc.createElement("li");
    li.className = "wm-ecrire__jauge";
    li.dataset.wmEcrireJauge = portee;

    const tete = r.doc.createElement("p");
    tete.className = "wm-ecrire__jauge-tete";
    const nom = r.doc.createElement("span");
    nom.className = "wm-ecrire__jauge-nom";
    nom.textContent = PORTEES_ECRITES[portee as keyof typeof PORTEES_ECRITES];
    const dit = r.doc.createElement("span");
    dit.className = "wm-ecrire__jauge-dit";
    dit.dataset.wmEcrireJaugeDit = "";
    dit.textContent = direLObjectif(faits, cible);
    tete.append(nom, dit);

    //  LA BARRE N'EST LÀ QUE S'IL Y A UNE CIBLE : une barre vide pour
    //  « pas d'objectif » dit le contraire de ce qu'elle montre.
    const barre = r.doc.createElement("span");
    barre.className = "wm-ecrire__barre";
    barre.hidden = cible === null;
    const part = r.doc.createElement("span");
    part.className = "wm-ecrire__barre-part";
    part.style.width = `${Math.round(partDeLObjectif(faits, cible ?? 0) * 100)}%`;
    barre.append(part);

    const pied = r.doc.createElement("p");
    pied.className = "wm-ecrire__jauge-pied";
    if (!estLeRp) {
      const rps = etat.rp[portee] ?? 0;
      const compte = r.doc.createElement("span");
      compte.className = "wm-ecrire__jauge-rp";
      compte.textContent = `${rps} RP`;
      pied.append(compte);
    }
    const etiquette = r.doc.createElement("label");
    etiquette.className = "wm-ecrire__invisible";
    etiquette.htmlFor = `wm-ecrire-objectif-${portee}`;
    etiquette.textContent = `Objectif de mots — ${
      PORTEES_ECRITES[portee as keyof typeof PORTEES_ECRITES]
    }`;
    const champ = r.doc.createElement("input");
    champ.id = `wm-ecrire-objectif-${portee}`;
    champ.className = "wm-ecrire__objectif";
    champ.type = "number";
    champ.min = "0";
    champ.step = "50";
    champ.placeholder = "objectif";
    champ.value = cible === null ? "" : String(cible);
    champ.dataset.wmEcrireObjectif = portee;
    champ.addEventListener("change", () => {
      const voulu = lireUnObjectif(champ.value);
      //  CE QUI N'EST PAS UN OBJECTIF NE PART PAS : on remet ce qui
      //  était là, sans message d'erreur — le champ se corrige seul.
      if (voulu === null) {
        champ.value = cible === null ? "" : String(cible);
        return;
      }
      void (async () => {
        const fait = await poserUnObjectif(
          r.acces,
          r.jeton,
          r.joueurId,
          portee,
          voulu,
        );
        if (!fait) {
          champ.value = cible === null ? "" : String(cible);
          return;
        }
        const objectifs = { ...etat.objectifs };
        if (voulu > 0) objectifs[portee] = voulu;
        else delete objectifs[portee];
        etat = { ...etat, objectifs };
        peindre();
      })();
    });
    pied.append(etiquette, champ);

    li.append(tete, barre, pied);
    return li;
  };

  const peindre = () => {
    p.jauges.textContent = "";
    for (const portee of PORTEES) p.jauges.append(ligne(portee));
  };

  //  LA LIGNE « CE RP » SUIT LA FRAPPE, et elle seule : repeindre les
  //  quatre lignes à chaque lettre détruirait le champ dans lequel on
  //  est peut-être en train de taper un objectif.
  const rafraichirLeRp = () => {
    const li = p.jauges.querySelector<HTMLElement>('[data-wm-ecrire-jauge="rp"]');
    if (li === null) return;
    const faits = motsDuTexte();
    const cible = etat.objectifs.rp ?? null;
    const dit = li.querySelector<HTMLElement>("[data-wm-ecrire-jauge-dit]");
    if (dit !== null) dit.textContent = direLObjectif(faits, cible);
    const part = li.querySelector<HTMLElement>(".wm-ecrire__barre-part");
    if (part !== null) {
      part.style.width = `${Math.round(partDeLObjectif(faits, cible ?? 0) * 100)}%`;
    }
  };

  const relire = async () => {
    const lu = await lireMonEcriture(r.acces, r.jeton);
    if (lu !== null) etat = lu;
    peindre();
  };

  peindre();
  return { relire, repeindre: peindre, rafraichirLeRp };
}

export type Reglages = {
  readonly doc: Document;
  readonly acces: ConfigSupabase;
  readonly jeton: string;
  readonly joueurId: string;
  //  LA RACINE DES DONNÉES, pour `carte.json` et `forums.json` — les
  //  deux fichiers qui disent où un nouveau sujet peut aller.
  //  Facultative : sans elle, le menu des forums le dit, et le reste
  //  de l'onglet marche.
  readonly racine?: string | null;
  readonly maintenant?: () => number;
  /** Mon pseudo, pour dire « à répondre » quand le dernier message
   *  n'est pas le mien. */
  readonly pseudo?: string | null;
};

/** Monte l'onglet Écrire. Rend `false` si la page ne s'y prête pas. */
export function poserEcrire(r: Reglages): boolean {
  const p = pieces(r.doc);
  if (p === null) return false;
  const horloge = r.maintenant ?? (() => Date.now());
  const atelier = poserLAtelier(r.doc, p.corps, p.outils);

  let brouillons: Brouillon[] = [];
  let ouverte = 1;
  let minuteur: ReturnType<typeof setTimeout> | undefined;
  let session: Session | null = null;
  const notes = new Set<string>();
  //  LE VOLET SE CHOISIT PLUS BAS — `brancherLesVolets` a besoin de la
  //  page montée. En attendant, changer de volet ne fait rien, ce qui
  //  est le bon comportement avant que l'onglet soit branché.
  let montrerLeVolet: (lequel: string) => void = () => {};
  let tictac: ReturnType<typeof setInterval> | undefined;
  //  LE SPRINT COMMUN EN COURS (0192), s'il y en a un : à la fin, ses
  //  mots partent au chat au lieu d'être notés en solo.
  let sprintCommun: number | null = null;
  let ensemble = false;
  let chat: Chat | null = null;

  const courant = (): Brouillon => {
    const t = brouillons.find((b) => b.place === ouverte);
    return t ??
      {
        place: ouverte,
        sujet_id: null,
        forum_id: null,
        titre: "",
        corps: "",
        mots: 0,
        modifie_le: new Date(0).toISOString(),
      };
  };

  // ── le compteur, les places, l'état ──────────────────────────────

  const objectifs = brancherLesObjectifs(
    r,
    p,
    () => compterLesMots(p.corps.value),
  );

  const peindreLeCompte = () => {
    p.mots.textContent = String(compterLesMots(p.corps.value));
    objectifs.rafraichirLeRp();
  };

  const peindreLesPlaces = () => {
    p.places.textContent = "";
    for (const place of PLACES) {
      const b = brouillons.find((x) => x.place === place);
      const li = r.doc.createElement("li");
      const bouton = r.doc.createElement("button");
      bouton.type = "button";
      bouton.className = "wm-ecrire__place" +
        (b === undefined ? " wm-ecrire__place--vide" : "");
      bouton.setAttribute("aria-current", place === ouverte ? "true" : "false");
      const nom = r.doc.createElement("span");
      nom.className = "wm-ecrire__place-nom";
      nom.textContent = ditDeLaPlace(b);
      const dit = r.doc.createElement("span");
      dit.className = "wm-ecrire__place-dit";
      dit.textContent = b === undefined ? "—" : `${b.mots} mots`;
      bouton.append(nom, dit);
      //  OUVRIR UNE PLACE RAMÈNE AU TEXTE : on vient de choisir ce
      //  qu'on veut écrire, et rester sur la liste obligerait à
      //  cliquer une seconde fois pour le voir.
      bouton.addEventListener("click", () => {
        ouvrirLaPlace(place);
        montrerLeVolet("texte");
      });
      li.append(bouton);
      //  SUPPRIMER DEMANDE CONFIRMATION, dans une fenêtre du carnet et
      //  pas une alerte du navigateur : un brouillon effacé ne revient pas.
      if (b !== undefined) {
        const retirer = r.doc.createElement("button");
        retirer.type = "button";
        retirer.className = "wm-ecrire__place-retirer";
        retirer.textContent = "Supprimer";
        retirer.dataset.wmEcrireSupprimer = String(place);
        retirer.setAttribute("aria-label", `Supprimer le brouillon « ${ditDeLaPlace(b)} »`);
        retirer.addEventListener("click", () => confirmerLaSuppression(place));
        li.append(retirer);
      }
      p.places.append(li);
    }
  };

  const confirmerLaSuppression = (place: number): void => {
    const b = brouillons.find((x) => x.place === place);
    if (b === undefined) return;
    const fenetre = r.doc.createElement("dialog");
    fenetre.className = "wm-ecrire__confirmer";
    fenetre.dataset.wmEcrireConfirmer = "";
    fenetre.setAttribute("aria-labelledby", "wm-ecrire-confirmer-titre");
    const titre = r.doc.createElement("h2");
    titre.id = "wm-ecrire-confirmer-titre";
    titre.textContent = "Supprimer ce brouillon ?";
    const dit = r.doc.createElement("p");
    dit.textContent = `« ${
      ditDeLaPlace(b)
    } » et ses ${b.mots} mots seront effacés. Ça ne se rattrape pas.`;
    const gestes = r.doc.createElement("div");
    gestes.className = "wm-ecrire__confirmer-gestes";
    const non = r.doc.createElement("button");
    non.type = "button";
    non.className = "wm-carnet__bouton";
    non.textContent = "Garder le brouillon";
    non.dataset.wmEcrireConfirmerNon = "";
    const oui = r.doc.createElement("button");
    oui.type = "button";
    oui.className = "wm-carnet__bouton wm-carnet__bouton--danger";
    oui.textContent = "Supprimer";
    oui.dataset.wmEcrireConfirmerOui = "";
    const fermer = () => {
      fenetre.close();
      fenetre.remove();
    };
    non.addEventListener("click", fermer);
    fenetre.addEventListener("cancel", () => fenetre.remove());
    oui.addEventListener("click", async () => {
      oui.disabled = true;
      const fait = await effacerLeBrouillon(r.acces, r.jeton, place);
      if (!fait) {
        dit.textContent = "Pas supprimé — réessaie dans un moment.";
        oui.disabled = false;
        return;
      }
      brouillons = brouillons.filter((x) => x.place !== place);
      try {
        const local = lireLeLocal();
        if (local?.place === place) localStorage.removeItem(CLEF_LOCALE);
      } catch { /* navigation privée */ }
      fermer();
      if (place === ouverte) {
        if (minuteur !== undefined) clearTimeout(minuteur);
        minuteur = undefined;
        ouvrirLaPlace(place);
      } else {
        peindreLesPlaces();
        peindreOu();
      }
    });
    gestes.append(non, oui);
    fenetre.append(titre, dit, gestes);
    (r.doc.querySelector(".wm-ecrire") ?? r.doc.body).append(fenetre);
    fenetre.showModal();
    non.focus();
  };

  const peindreLaTete = () => {
    const b = courant();
    p.sujet.textContent = ditDeLaPlace(brouillons.find((x) => x.place === ouverte));
    p.etat.textContent = `Brouillon ${ouverte} sur 3`;
    p.envoyer.textContent = b.sujet_id === null
      ? "Ouvrir un nouveau sujet →"
      : "Envoyer dans le sujet →";
  };

  const ouvrirLaPlace = (place: number) => {
    ouverte = place;
    const b = courant();
    p.corps.value = texteARetenir(b, lireLeLocal());
    //  LA VOIE SUIT LE BROUILLON QU'ON OUVRE : celui qui a un sujet
    //  est une réponse, les autres sont des sujets à ouvrir.
    voie = b.sujet_id === null ? "nouveau" : "reponse";
    p.lien.value = "";
    peindreLaTete();
    peindreLesPlaces();
    peindreLeCompte();
    peindreOu();
  };

  // ── l'enregistrement, deux secondes après la dernière frappe ─────

  const enregistrer = async () => {
    const corps = p.corps.value;
    const mots = compterLesMots(corps);
    const avant = courant();
    const b: Brouillon = { ...avant, place: ouverte, corps, mots };
    p.etat.textContent = "Enregistrement…";
    const fait = await ecrireLeBrouillon(r.acces, r.jeton, r.joueurId, b);
    if (!fait) {
      //  ON NE DIT PAS « ENREGISTRÉ » QUAND ÇA N'A PAS MARCHÉ, et le
      //  texte est dans localStorage de toute façon : la phrase dit
      //  quoi faire, pas seulement que c'est cassé.
      p.etat.textContent = "Pas enregistré — ton texte est gardé ici, réessaie dans un moment";
      return;
    }
    b.modifie_le = new Date().toISOString();
    brouillons = [...brouillons.filter((x) => x.place !== ouverte), b]
      .sort((x, y) => x.place - y.place);
    p.etat.textContent = "Enregistré";
    peindreLesPlaces();
  };

  // ── OÙ ÇA PART ───────────────────────────────────────────────────
  //
  //  « Pouvoir ajouter un titre au sujet si on veut. Pouvoir ouvrir un
  //  nouveau sujet et sélectionner l'endroit où on veut le poster dans
  //  le forum. Pouvoir répondre à un de nos rps (soit on récupère ce
  //  qu'il y a dans "mes rps", soit on met directement le lien). »
  //  — 1er décembre.
  //
  //  LE CHOIX VIT DANS LE BROUILLON, pas dans la page : un brouillon se
  //  reprend le lendemain, et souvent sur une autre machine. C'est la
  //  0093 pour le forum, et la 0032 pour le titre et le sujet.

  let destinations: readonly Destination[] = [];
  let mesRp: readonly MonRp[] = [];
  /** La voie choisie à l'écran. Elle suit le brouillon à l'ouverture,
   *  puis les boutons : on peut vouloir « Répondre à un RP » AVANT
   *  d'avoir choisi lequel. */
  let voie: "nouveau" | "reponse" = "nouveau";

  const peindreLeForum = () => {
    const choisi = courant().forum_id;
    p.forum.textContent = "";
    const rien = r.doc.createElement("option");
    rien.value = "";
    rien.textContent = destinations.length === 0
      ? "la liste des forums n'a pas pu être lue"
      : "— choisis un forum —";
    p.forum.append(rien);
    //  GROUPÉ PAR FAMILLE : trente endroits en une seule liste à plat
    //  se cherchent à l'œil, et les zones sont ce qu'on choisit le plus.
    for (const famille of famillesDe(destinations)) {
      const groupe = r.doc.createElement("optgroup");
      groupe.label = famille;
      for (const d of destinations.filter((x) => x.famille === famille)) {
        const o = r.doc.createElement("option");
        o.value = String(d.forumId);
        o.textContent = d.nom;
        groupe.append(o);
      }
      p.forum.append(groupe);
    }
    p.forum.value = choisi === null ? "" : String(choisi);
    //  UN FORUM GARDÉ QUE LA LISTE NE CONNAÎT PLUS ne doit pas
    //  disparaître du menu : il est écrit dans le brouillon, et
    //  l'effacer en silence changerait la destination sans le dire.
    if (choisi !== null && p.forum.value === "") {
      const o = r.doc.createElement("option");
      o.value = String(choisi);
      o.textContent = `Forum ${choisi}`;
      p.forum.append(o);
      p.forum.value = String(choisi);
    }
  };

  const peindreMesRp = () => {
    const b = courant();
    p.monRp.textContent = "";
    const rien = r.doc.createElement("option");
    rien.value = "";
    rien.textContent = mesRp.length === 0
      ? "aucun RP ouvert — mets le lien"
      : "— choisis un de tes RP —";
    p.monRp.append(rien);
    for (const rp of mesRp) {
      const o = r.doc.createElement("option");
      o.value = String(rp.sujetId);
      o.textContent = rp.titre;
      p.monRp.append(o);
    }
    //  LE SUJET DU BROUILLON EST SÉLECTIONNÉ S'IL EST DANS LA LISTE ;
    //  sinon le champ du lien le porte, et c'est aussi vrai.
    p.monRp.value = b.sujet_id !== null &&
        mesRp.some((x) => x.sujetId === b.sujet_id)
      ? String(b.sujet_id)
      : "";
  };

  // ── TU RÉPONDS À : les RP en puces, au-dessus de tout ────────────
  //
  //  « On choisit le rp pour lequel on va répondre, on a quelques idées
  //  et hop, on se pose et on écrit. » — 27 décembre. Le menu « Un de
  //  mes RP » reste plus bas pour les autres ; les puces montrent
  //  d'abord ceux qui attendent une réponse.

  const aRepondre = (rp: MonRp): boolean => {
    const moi = (r.pseudo ?? "").trim().toLowerCase();
    const dernier = (rp.dernierAuteur ?? "").trim().toLowerCase();
    return dernier !== "" && dernier !== moi;
  };

  const direPour = (mot: string): void => {
    const dit = r.doc.querySelector<HTMLElement>("[data-wm-ecrire-pour-dit]");
    if (dit === null) return;
    dit.textContent = mot;
    dit.hidden = mot === "";
  };

  /** Une place libre pour un nouveau texte : l'ouverte si elle est
   *  vide, sinon la première vide. `null` quand les trois sont prises. */
  const placeLibre = (): number | null => {
    const vide = (pl: number) => {
      const b = brouillons.find((x) => x.place === pl);
      return b === undefined || b.corps.trim() === "" && b.sujet_id === null;
    };
    if (vide(ouverte) && p.corps.value.trim() === "") return ouverte;
    return PLACES.find((pl) => pl !== ouverte && vide(pl)) ?? null;
  };

  const choisirLeRp = (sujet: number | null): void => {
    direPour("");
    if (sujet !== null) {
      const deja = brouillons.find((b) => b.sujet_id === sujet);
      if (deja !== undefined) {
        ouvrirLaPlace(deja.place);
        return;
      }
    }
    const libre = placeLibre();
    if (libre === null) {
      direPour(
        "Tes trois brouillons sont pris : finis-en un, ou libère une place dans « Brouillons ».",
      );
      return;
    }
    if (libre !== ouverte) ouvrirLaPlace(libre);
    voie = sujet === null ? "nouveau" : "reponse";
    p.lien.value = "";
    changer({ sujet_id: sujet, forum_id: sujet === null ? courant().forum_id : null });
    atelier.page.focus();
  };

  const peindreLesPuces = (): void => {
    const liste = r.doc.querySelector<HTMLElement>("[data-wm-ecrire-pour-liste]");
    if (liste === null) return;
    const b = courant();
    liste.textContent = "";
    const tries = [...mesRp]
      .sort((x, y) => Number(aRepondre(y)) - Number(aRepondre(x)))
      .slice(0, 6);
    for (const rp of tries) {
      const bouton = r.doc.createElement("button");
      bouton.type = "button";
      bouton.className = "wm-ecrire__puce";
      bouton.dataset.wmEcrirePuce = String(rp.sujetId);
      bouton.setAttribute("aria-pressed", String(b.sujet_id === rp.sujetId));
      const titre = r.doc.createElement("span");
      titre.className = "wm-ecrire__puce-titre";
      titre.textContent = rp.titre;
      const dit = r.doc.createElement("span");
      dit.className = "wm-ecrire__puce-dit";
      const attend = aRepondre(rp);
      if (attend) dit.dataset.wmAttend = "";
      const brouillon = brouillons.find((x) => x.sujet_id === rp.sujetId);
      dit.textContent = (attend ? `À répondre · ${rp.dernierAuteur} a écrit` : "À jour") +
        (brouillon !== undefined && brouillon.mots > 0
          ? ` · brouillon ${brouillon.mots} mots`
          : "");
      bouton.append(titre, dit);
      bouton.addEventListener("click", () => choisirLeRp(rp.sujetId));
      liste.append(bouton);
    }
    if (tries.length === 0) {
      const rien = r.doc.createElement("span");
      rien.className = "wm-ecrire__puce-rien";
      rien.textContent = "Aucun RP en cours dans « Mes RP ».";
      liste.append(rien);
    }
  };

  for (const bouton of r.doc.querySelectorAll<HTMLElement>("[data-wm-ecrire-pour-geste]")) {
    bouton.addEventListener("click", () => {
      if (bouton.dataset.wmEcrirePourGeste === "lien") {
        voie = "reponse";
        peindreOu();
        p.lien.focus();
        return;
      }
      choisirLeRp(null);
    });
  }

  // ── LA MISE EN PAGE : son volet, ses voix ───────────────────────

  /** Le titre à mettre en tête : celui du brouillon, ou celui du RP. */
  const titreDuCourant = (): string => {
    const b = courant();
    if (b.titre.trim() !== "") return b.titre.trim();
    return mesRp.find((x) => x.sujetId === b.sujet_id)?.titre ?? "";
  };

  const interlocuteur = (): string | null => {
    const choisi = mesRp.find((x) => x.sujetId === courant().sujet_id);
    return choisi !== undefined && aRepondre(choisi) ? choisi.dernierAuteur ?? null : null;
  };

  const nommerLesVoix = (): void => {
    const mep = courant().mise_en_page ?? null;
    const autre = mep?.voix.find((v) => v.cle === "autre")?.nom ?? "";
    atelier.nommerLAutre(autre !== "" ? autre : interlocuteur());
    atelier.nommerLesPnj(
      (mep?.voix ?? []).filter((v) => v.cle.startsWith("pnj")).map((v) => ({
        cle: v.cle,
        nom: v.nom,
      })),
    );
  };

  const hoteMep = r.doc.querySelector<HTMLElement>("[data-wm-mep]");
  const volet: VoletDeMiseEnPage | null = hoteMep === null ? null : poserLaMiseEnPage({
    doc: r.doc,
    hote: hoteMep,
    acces: r.acces,
    jeton: r.jeton,
    joueurId: r.joueurId,
    racine: r.racine,
    lire: () => ({
      corps: p.corps.value,
      titre: titreDuCourant(),
      mep: courant().mise_en_page ?? null,
    }),
    ecrire: (mep) => changer({ mise_en_page: mep }),
    noms: () => ({ moi: r.pseudo ?? "", autre: interlocuteur() }),
    surVoix: () => nommerLesVoix(),
  });
  r.doc.querySelector("[data-wm-ecrire-vers-mep]")?.addEventListener(
    "click",
    () => montrerLeVolet("mise-en-page"),
  );

  //  LES STATS : leur volet se lit quand il se montre.
  const hoteStats = r.doc.querySelector<HTMLElement>("[data-wm-stats]");
  if (hoteStats !== null) {
    poserLesStats({
      doc: r.doc,
      hote: hoteStats,
      acces: r.acces,
      jeton: r.jeton,
      joueurId: r.joueurId,
    });
  }

  const peindreOu = (): void => {
    peindreLesPuces();
    nommerLesVoix();
    volet?.repeindre();
    const b = courant();
    for (const bouton of r.doc.querySelectorAll("[data-wm-ecrire-ou-mode]")) {
      const quelle = bouton.getAttribute("data-wm-ecrire-ou-mode");
      bouton.setAttribute("aria-pressed", quelle === voie ? "true" : "false");
    }
    for (const bloc of r.doc.querySelectorAll<HTMLElement>("[data-wm-ecrire-ou-voie]")) {
      bloc.hidden = bloc.getAttribute("data-wm-ecrire-ou-voie") !== voie;
    }
    if (p.titre.value !== b.titre) p.titre.value = b.titre;
    peindreLeForum();
    peindreMesRp();
    p.ouDit.textContent = direLaDestination(b.sujet_id, b.forum_id, destinations);
    peindreLesOptions();
  };

  // ── CE QUE TU FAIS ───────────────────────────────────────────────
  //
  //  « Avoir les mêmes options que dans un sujet. » Les deux que le
  //  carnet peut proposer sans mentir, et le bloc écrit DANS le texte
  //  — c'est ce que la barre du sujet lit pour s'ouvrir sur l'état du
  //  message. Une seule vérité, écrite une fois, lue deux fois.
  //
  //  ET SEULEMENT DANS UNE ZONE SAUVAGE : ailleurs, la relève ne lit
  //  aucun bloc d'action — elle ne parcourt que les zones —, et le
  //  joueur n'aurait aucun moyen de comprendre pourquoi rien ne se
  //  passe. C'est la règle 4 de la planche 45, et elle vaut ici aussi.

  const peindreLesOptions = (): void => {
    const b = courant();
    const famille = familleOuVaLeTexte(
      b.sujet_id,
      b.forum_id,
      mesRp,
      destinations,
    );
    const dansUneZone = famille === FAMILLE_ZONE;
    p.options.hidden = !dansUneZone;
    if (!dansUneZone) return;
    const posee = actionDuBrouillon(p.corps.value);
    p.actions.textContent = "";
    for (const o of OPTIONS_DU_CARNET) {
      const bouton = r.doc.createElement("button");
      bouton.type = "button";
      bouton.className = "wm-ecrire__duree";
      bouton.dataset.wmEcrireAction = o.cle;
      bouton.textContent = o.libelle;
      const choisie = o.cle === "rien" ? posee === null : posee?.type === o.cle;
      bouton.setAttribute("aria-pressed", choisie ? "true" : "false");
      bouton.addEventListener("click", () => {
        //  « NE RIEN FAIRE » RETIRE LE BLOC ; les deux autres
        //  basculent. C'est la même fonction que la barre du sujet —
        //  `redaction.ts` —, donc les deux écrans ne peuvent pas se
        //  contredire.
        p.corps.value = o.cle === "rien"
          ? sansAction(p.corps.value)
          : basculer(p.corps.value, { type: o.cle });
        //  LE TEXTE A CHANGÉ : on compte, on garde, on enregistre —
        //  exactement comme une frappe, parce que c'en est une.
        peindreLeCompte();
        garderEnLocal(ouverte, p.corps.value);
        if (minuteur !== undefined) clearTimeout(minuteur);
        minuteur = setTimeout(() => void enregistrer(), ATTENTE_MS);
        peindreLesOptions();
      });
      p.actions.append(bouton);
    }
    p.actionsDit.textContent = posee === null
      ? "Rien n'est envoyé sans toi. Les options de combat restent dans le " +
        "sujet : elles demandent un combat ouvert."
      : "C'est écrit à la fin de ton texte — tu peux l'effacer à la main, " +
        "et le sujet rouvrira sur ce choix.";
  };

  const changer = (quoi: Partial<Brouillon>) => {
    const b: Brouillon = { ...courant(), ...quoi, place: ouverte };
    brouillons = [...brouillons.filter((x) => x.place !== ouverte), b]
      .sort((x, y) => x.place - y.place);
    peindreLaTete();
    peindreLesPlaces();
    peindreOu();
    if (minuteur !== undefined) clearTimeout(minuteur);
    minuteur = setTimeout(() => void enregistrer(), ATTENTE_MS);
  };

  for (const bouton of r.doc.querySelectorAll("[data-wm-ecrire-ou-mode]")) {
    bouton.addEventListener("click", () => {
      const quelle = bouton.getAttribute("data-wm-ecrire-ou-mode");
      voie = quelle === "reponse" ? "reponse" : "nouveau";
      //  CHOISIR « UN NOUVEAU SUJET » OUBLIE LE SUJET, et c'est le
      //  sens du geste : on n'écrit plus dans ce fil-là. Le titre et le
      //  forum restent, eux — on vient de les choisir.
      if (voie === "nouveau" && courant().sujet_id !== null) {
        changer({ sujet_id: null });
        return;
      }
      peindreOu();
    });
  }

  p.forum.addEventListener("change", () => {
    const n = Number(p.forum.value);
    changer({
      forum_id: Number.isInteger(n) && n > 0 ? n : null,
      //  UN FORUM CHOISI VEUT DIRE NOUVEAU SUJET : garder un sujet
      //  en plus ferait deux destinations pour un texte.
      sujet_id: null,
    });
  });

  p.titre.addEventListener("input", () => changer({ titre: p.titre.value }));

  p.monRp.addEventListener("change", () => {
    const n = Number(p.monRp.value);
    if (!Number.isInteger(n) || n <= 0) {
      changer({ sujet_id: null });
      return;
    }
    p.lien.value = "";
    changer({ sujet_id: n });
  });

  //  LE LIEN SE LIT COMME DANS « MES RP » : `sujetDeLAdresse` accepte
  //  l'adresse entière, le `/t1021-titre#15755`, ou le numéro nu. Ce
  //  qui ne se lit pas ne change rien, et l'écran continue de dire où
  //  ça part — un message d'erreur pour un lien à moitié collé serait
  //  du bruit.
  p.lien.addEventListener("change", () => {
    const sujet = sujetDeLAdresse(p.lien.value);
    if (sujet === null) {
      p.ouDit.textContent = p.lien.value.trim() === ""
        ? direLaDestination(
          courant().sujet_id,
          courant().forum_id,
          destinations,
        )
        : "Ce lien ne porte pas de numéro de sujet";
      return;
    }
    p.monRp.value = "";
    changer({ sujet_id: sujet });
  });

  p.corps.addEventListener("input", () => {
    peindreLeCompte();
    //  EFFACER LE BLOC À LA MAIN DÉCOCHE LE BOUTON : la barre du sujet
    //  suit le texte, celle-ci aussi.
    peindreLesOptions();
    //  LE FILET LOCAL À CHAQUE FRAPPE, l'enregistrement après deux
    //  secondes de silence. L'un est gratuit, l'autre traverse le
    //  réseau : les confondre ferait une requête par lettre.
    garderEnLocal(ouverte, p.corps.value);
    if (minuteur !== undefined) clearTimeout(minuteur);
    minuteur = setTimeout(() => void enregistrer(), ATTENTE_MS);
  });

  // ── la barre de mise en forme ────────────────────────────────────
  //
  //  « Est-ce que pour le bloc d'édition, tu peux faire le même que tu
  //  as fait dans le formulaire de présentation ? Il était super. »
  //  — 1er décembre.
  //
  //  C'EST LA MÊME BARRE, littéralement : `barre-de-balises.ts`, celle
  //  de la fiche. Sept boutons BBCode en toutes lettres (G, I, S, B,
  //  «», ≡, ⚯) laissaient la place à vingt boutons en icônes, les
  //  trois menus et le sélecteur de couleur.
  //
  //  ET ELLE ÉCRIT DU HTML, LÀ OÙ CELLE-CI ÉCRIVAIT DU BBCODE. Les
  //  deux marchent dans un message de ce forum — la carte dresseur et
  //  la fiche de présentation sont du HTML, et elles s'affichent. En
  //  garder deux dialectes aurait voulu dire écrire chaque balise deux
  //  fois, et la première oubliée aurait donné un bouton qui pose un
  //  code mort.
  //  LA PAGE MISE EN FORME a pris la place de la barre de balises (27
  //  décembre) : voir `atelier.ts`. Elle est posée en haut de
  //  `poserEcrire`, avant que le premier brouillon s'ouvre.

  // ── le focus : la même page, moins le reste ──────────────────────

  const carnet = r.doc.querySelector<HTMLElement>(".wm-carnet");
  const basculerLeFocus = (ouvert: boolean) => {
    r.doc.documentElement.toggleAttribute("data-wm-ecrire-focus", ouvert);
    if (ouvert) {
      p.section.setAttribute("data-wm-focus", "");
      carnet?.setAttribute("data-wm-focus", "");
      p.focus.textContent = "Quitter le focus";
      p.relire.hidden = false;
      //  LE PLEIN ÉCRAN PEUT ÊTRE REFUSÉ — un navigateur l'exige en
      //  réponse à un geste, et certains le bloquent. Le focus marche
      //  sans lui : c'est la classe qui fait le travail.
      void r.doc.documentElement.requestFullscreen?.().catch(() => {});
      void chargerLeTiroir();
      return;
    }
    p.section.removeAttribute("data-wm-focus");
    carnet?.removeAttribute("data-wm-focus");
    p.focus.textContent = "Mode focus";
    p.relire.hidden = true;
    p.tiroir.hidden = true;
    if (r.doc.fullscreenElement !== null) void r.doc.exitFullscreen?.().catch(() => {});
  };

  p.focus.addEventListener("click", () => {
    basculerLeFocus(!p.section.hasAttribute("data-wm-focus"));
  });

  //  L'AMBIANCE DU FOCUS : celle du thème par défaut (« un mode sombre
  //  imposé à quelqu'un qui a choisi Aube, c'est une préférence qu'on
  //  lui reprend »), ou la nuit, ou le papier, au choix — et retenue.
  const CLEF_AMBIANCE = "wm.ecrire.ambiance";
  const peindreLAmbiance = (a: string): void => {
    if (a === "theme") delete p.section.dataset.wmAmbiance;
    else p.section.dataset.wmAmbiance = a;
    //  Le chat garde ses couleurs de charte : il passe au sombre avec la nuit.
    r.doc.querySelector("[data-wm-ecrire-chat]")?.classList.toggle("wm-sombre", a === "nuit");
    for (const b of r.doc.querySelectorAll<HTMLElement>("[data-wm-ecrire-ambiance]")) {
      b.setAttribute("aria-pressed", String(b.dataset.wmEcrireAmbiance === a));
    }
  };
  let ambiance = "theme";
  try {
    ambiance = localStorage.getItem(CLEF_AMBIANCE) ?? "theme";
  } catch { /* navigation privée */ }
  peindreLAmbiance(ambiance);
  for (const b of r.doc.querySelectorAll<HTMLElement>("[data-wm-ecrire-ambiance]")) {
    b.addEventListener("click", () => {
      const a = b.dataset.wmEcrireAmbiance ?? "theme";
      try {
        localStorage.setItem(CLEF_AMBIANCE, a);
      } catch { /* tant pis */ }
      peindreLAmbiance(a);
    });
  }
  r.doc.querySelector("[data-wm-ecrire-sortir]")?.addEventListener(
    "click",
    () => basculerLeFocus(false),
  );

  //  ÉCHAP SORT DU PLEIN ÉCRAN TOUT SEUL : le navigateur s'en charge, et
  //  on écoute l'événement plutôt que la touche. Écouter la touche
  //  laisserait la classe posée quand le plein écran est quitté
  //  autrement — par le bouton du navigateur, par exemple.
  r.doc.addEventListener("fullscreenchange", () => {
    if (r.doc.fullscreenElement === null && p.section.hasAttribute("data-wm-focus")) {
      basculerLeFocus(false);
    }
  });

  // ── le tiroir de relecture ───────────────────────────────────────

  const chargerLeTiroir = async () => {
    const b = courant();
    if (b.sujet_id === null) return;
    p.tiroir.hidden = false;
    p.tiroirTete.textContent = "Le dernier message du sujet";
    p.tiroirCorps.textContent = "Un instant…";
    const dit = await dernierMessageDuSujet(b.sujet_id);
    //  PAS UNE PANNE DU CARNET : le tiroir est un confort. On le dit et
    //  on laisse écrire.
    p.tiroirCorps.textContent = dit ??
      "Le dernier message n'a pas pu être chargé. Tu peux l'ouvrir dans le sujet.";
  };

  p.relire.addEventListener("click", () => void chargerLeTiroir());

  // ── l'envoi : le formulaire natif, jamais nous ───────────────────

  p.envoyer.addEventListener("click", () => {
    const b = courant();
    //  ON VA AU SUJET, PAS AU FORMULAIRE, quand il y en a un : « ça le
    //  colle dans le bloc de réponse rapide et on a les options
    //  habituelles en dessous ». Les options vivent là, avec la relève
    //  derrière ; le grand formulaire de réponse n'en a aucune.
    const adresse = adresseDeDepart(b.sujet_id, b.forum_id);
    if (adresse === null) return;
    //  LE CORPS NE PART PAS DANS L'ADRESSE : un message de RP dépasse de
    //  loin ce qu'une URL supporte. Il passe par `localStorage` — même
    //  origine —, et `passation.ts` le pose là-bas.
    //
    //  LA MISE EN PAGE S'APPLIQUE ICI, À L'ENVOI, et seulement ici : le
    //  brouillon garde le texte tel qu'il a été écrit (0186).
    const mep = b.mise_en_page ?? null;
    const texte = mep === null
      ? p.corps.value
      : habiller(p.corps.value, mep, { titre: titreDuCourant() });
    let passe = false;
    try {
      localStorage.setItem(
        CLEF_PASSATION,
        ecrirePassation({
          sujet: b.sujet_id,
          forum: b.forum_id,
          titre: b.titre,
          corps: texte,
          quand: horloge(),
        }),
      );
      passe = true;
    } catch {
      //  UN NAVIGATEUR QUI REFUSE LE MAGASIN — navigation privée, site
      //  bloqué — ne doit pas empêcher d'envoyer : le presse-papiers
      //  reste, et la phrase dit quoi faire.
      passe = false;
    }
    //  LE PRESSE-PAPIERS EN DOUBLURE, TOUJOURS : si la passation
    //  échoue, ou si la page d'arrivée charge mal, le texte est quand
    //  même quelque part. « Il pourrait poster, il a les identifiants.
    //  Mais la fiche serait signée d'un robot. »
    void navigator.clipboard?.writeText(texte).catch(() => {});
    p.etat.textContent = passe
      ? "Ton texte t'attend dans la réponse rapide — avec les options en dessous"
      : "Texte copié — colle-le dans le formulaire qui s'ouvre";
    globalThis.open(adresse, "_blank", "noopener");
    //  LE JOURNAL SE REMPLIT ICI, et nulle part ailleurs : c'est le
    //  seul instant où quelqu'un sait combien de mots viennent d'être
    //  écrits. DEUX CLICS NE COMPTENT PAS DEUX FOIS — le même texte
    //  envoyé deux fois est le même texte.
    if (!notes.has(texte)) {
      notes.add(texte);
      void (async () => {
        const fait = await noterUneEcriture(
          r.acces,
          r.jeton,
          r.joueurId,
          compterLesMots(p.corps.value),
          b.sujet_id,
        );
        if (fait) await objectifs.relire();
      })();
    }
  });

  // ── la session, façon sprint ─────────────────────────────────────
  //
  //  « Faudrait que ça fasse comme pomodoro, qu'on voit le chrono ou
  //  qu'on le cache. Il faudrait quelque chose qui montre que le temps
  //  est fini. Ce serait bien de pouvoir programmer une session dans
  //  X min par exemple. Ou à la prochaine heure ronde, et avoir une
  //  petite notif quand ça se lance (c'est ce qui se passe dans
  //  discord avec le bot de "sprint"), pareil quand la session est
  //  finie. Ça doit fonctionner en mode focus. » — 1er décembre.
  //
  //  ── LE CHRONO EST DANS L'ÉDITEUR, PAS DANS LE BLOC DE SESSION ────
  //
  //  Parce que « ça doit fonctionner en mode focus », et qu'en focus
  //  le bloc de session n'est plus à l'écran : il ne reste que le
  //  cadre. Un chrono posé dans le bloc serait invisible exactement
  //  pendant l'heure où il sert.
  //
  //  ── LA NOTIFICATION EST UN BONUS, JAMAIS LA SEULE ANNONCE ────────
  //
  //  Le navigateur peut la refuser, et la plupart la refusent par
  //  défaut. Ce qui annonce vraiment est DANS LA PAGE : le chrono
  //  change de mot, le bandeau le dit, et le TITRE DE L'ONGLET le dit
  //  aussi — c'est ce qu'on voit quand on a changé d'onglet, et c'est
  //  le cas pendant une session d'écriture.

  let depart: "tout-de-suite" | "dans" | "heure-ronde" = "tout-de-suite";
  let dejaDemarree = false;
  const titreDOrigine = r.doc.title;

  /** Une notification du système, si elle est permise. Jamais
   *  demandée à froid : le permis se réclame au premier clic sur
   *  « Lancer », donc après un geste, comme les navigateurs
   *  l'exigent. */
  const sonner = (titre: string, corps: string): void => {
    try {
      const N = (globalThis as { Notification?: typeof Notification }).Notification;
      if (N === undefined || N.permission !== "granted") return;
      //  EN FOCUS, AUCUNE NOTIFICATION : « on ne reçoit aucune notif
      //  pour ne pas nous perturber » (27 décembre). Le chrono, dans le
      //  cadre, dit la fin sans sonner.
      if (p.section.hasAttribute("data-wm-focus")) return;
      new N(titre, { body: corps, tag: "wm-session" });
    } catch {
      //  Un navigateur qui a l'objet mais refuse l'appel : rien à
      //  faire, la page l'a déjà dit.
    }
  };

  const direLeTitre = (mot: string | null): void => {
    r.doc.title = mot === null ? titreDOrigine : `${mot} — ${titreDOrigine}`;
  };

  const direLaSession = () => {
    if (session === null) {
      p.enCours.hidden = true;
      p.chrono.hidden = true;
      p.arreter.hidden = true;
      direLeTitre(null);
      return;
    }
    p.enCours.hidden = false;
    p.arreter.hidden = false;
    const n = horloge();
    const ou = etatDeLaSession(session, n);

    if (ou === "attente") {
      const reste = direLeTemps(avantLeDepartEnSecondes(session, n));
      p.enCours.textContent = `Départ dans ${reste}.`;
      p.chronoTemps.textContent = `départ dans ${reste}`;
      p.chrono.hidden = chronoCache;
      direLeTitre(`⏳ ${reste}`);
      return;
    }

    if (ou === "en-cours") {
      //  LE PASSAGE DE L'ATTENTE AU DÉPART : on relève le compteur de
      //  mots ICI, et on annonce. Une seule fois — d'où `dejaDemarree`,
      //  parce que ce tour de boucle revient chaque seconde.
      if (!dejaDemarree) {
        dejaDemarree = true;
        session = demarrer(session, compterLesMots(p.corps.value));
        sonner("La session commence", "Bonne écriture.");
      }
      const reste = direLeTemps(restantEnSecondes(session, n));
      p.enCours.textContent = `Il reste ${reste}.`;
      p.chronoTemps.textContent = reste;
      p.chrono.hidden = chronoCache;
      direLeTitre(`✍ ${reste}`);
      return;
    }

    //  LA FIN SE VOIT DE TROIS FAÇONS, et aucune n'est une fenêtre
    //  modale : le bandeau, le chrono qui change de mot, et le titre
    //  de l'onglet. Le bilan compte les mots DE LA SESSION, pas le
    //  total du message.
    const faits = motsDeLaSession(session, compterLesMots(p.corps.value));
    //  LE SPRINT MENÉ AU BOUT EST NOTÉ (0187) : sa durée et ses mots,
    //  pour les stats. Un sprint arrêté avant la fin ne l'est pas.
    //  UN SPRINT COMMUN dit ses mots au chat, qui les note lui-même
    //  (`finir_mon_sprint` écrit aussi `sprint_fait`).
    if (sprintCommun !== null && chat !== null) {
      void chat.finir(sprintCommun, faits);
    } else {
      void noterUnSprint(
        r.acces,
        r.jeton,
        r.joueurId,
        Math.round((session.finLe - session.debutLe) / 60000),
        faits,
      );
    }
    sprintCommun = null;
    p.enCours.textContent = `Session terminée. ${faits} mots écrits pendant la session.`;
    p.chrono.hidden = false;
    p.chrono.dataset.wmFini = "oui";
    p.chronoTemps.textContent = `fini — ${faits} mots`;
    direLeTitre("✅ session finie");
    sonner("Session terminée", `${faits} mots écrits.`);
    session = null;
    dejaDemarree = false;
    if (tictac !== undefined) clearInterval(tictac);
  };

  /** Le chrono se cache, et il se rappelle. « Qu'on voit le chrono ou
   *  qu'on le cache » : certains écrivent mieux sans voir le temps
   *  descendre, et c'est justement eux qui lancent une session. */
  let chronoCache = false;
  p.chronoVoir.addEventListener("click", () => {
    chronoCache = !chronoCache;
    p.chronoVoir.setAttribute("aria-pressed", String(!chronoCache));
    p.chronoVoir.textContent = chronoCache ? "Voir le temps" : "Cacher le temps";
    direLaSession();
  });

  const lancer = (minutes: number) => {
    //  LE PERMIS SE DEMANDE ICI, pas au chargement : un carnet qui
    //  réclame les notifications en s'ouvrant est un carnet qu'on
    //  refuse sans lire.
    try {
      const N = (globalThis as { Notification?: typeof Notification }).Notification;
      if (N !== undefined && N.permission === "default") void N.requestPermission();
    } catch { /* un navigateur sans notifications : tant pis */ }

    const attente = depart === "tout-de-suite"
      ? 0
      : depart === "heure-ronde"
      ? jusquALHeureRonde(horloge())
      : Math.round(Number(p.dans.value));
    if (ensemble && chat !== null) {
      const ch = chat;
      p.enCours.hidden = false;
      p.enCours.textContent = "Le sprint s'annonce au chat…";
      void ch.lancer(minutes, attente).then((rep) => {
        if (typeof rep === "string") {
          p.enCours.textContent = rep;
          return;
        }
        commencerEnsemble(rep, minutes);
      });
      return;
    }
    const s = programmerUneSession(
      minutes,
      attente,
      compterLesMots(p.corps.value),
      horloge(),
    );
    if (s === null) {
      p.enCours.hidden = false;
      p.enCours.textContent = depart === "dans"
        ? "Ce départ n'est pas tenable. Entre 0 et 720 minutes d'attente, " +
          "1 à 240 de session."
        : "Cette durée n'est pas tenable. Entre entre 1 et 240 minutes.";
      return;
    }
    sprintCommun = null;
    commencer(s, minutes);
  };

  /** Un sprint commun, lancé ici ou rejoint au chat : le chrono part
   *  sur les heures du serveur, pour que tout le monde finisse ensemble. */
  const commencerEnsemble = (rep: SprintRejoint, minutes: number) => {
    const n = horloge();
    sprintCommun = rep.id;
    commencer({
      debutLe: rep.debutLe,
      finLe: rep.finLe,
      motsAuDebut: rep.debutLe <= n ? compterLesMots(p.corps.value) : null,
    }, minutes);
  };

  const commencer = (s: Session, minutes: number) => {
    session = s;
    dejaDemarree = etatDeLaSession(s, horloge()) !== "attente";
    if (dejaDemarree) sonner("La session commence", "Bonne écriture.");
    delete p.chrono.dataset.wmFini;
    if (tictac !== undefined) clearInterval(tictac);
    tictac = setInterval(direLaSession, 1000);
    direLaSession();
    for (const b of p.durees.querySelectorAll("[aria-pressed]")) {
      b.setAttribute(
        "aria-pressed",
        b.getAttribute("data-minutes") === String(minutes) ? "true" : "false",
      );
    }
  };

  p.arreter.addEventListener("click", () => {
    session = null;
    sprintCommun = null;
    dejaDemarree = false;
    if (tictac !== undefined) clearInterval(tictac);
    delete p.chrono.dataset.wmFini;
    direLaSession();
  });

  for (const b of p.departs.querySelectorAll<HTMLButtonElement>("[data-wm-ecrire-depart]")) {
    b.addEventListener("click", () => {
      depart = (b.dataset.wmEcrireDepart ?? "tout-de-suite") as typeof depart;
      for (const o of p.departs.querySelectorAll("[data-wm-ecrire-depart]")) {
        o.setAttribute("aria-pressed", String(o === b));
      }
      //  LE CHAMP « DANS X MIN » NE SERT QUE DANS CE MODE : le laisser
      //  actif ailleurs ferait taper un nombre qui n'est pas lu.
      p.dans.disabled = depart !== "dans";
      if (depart === "heure-ronde") {
        p.enCours.hidden = false;
        p.enCours.textContent =
          `La prochaine heure ronde est dans ${jusquALHeureRonde(horloge())} minutes. ` +
          "Choisis une durée pour lancer.";
      }
    });
  }
  //  LE CHAMP EST GRISÉ TANT QU'ON N'A PAS CHOISI « dans ».
  p.dans.disabled = true;

  for (const minutes of DUREES) {
    const bouton = r.doc.createElement("button");
    bouton.type = "button";
    bouton.className = "wm-ecrire__duree";
    bouton.textContent = minutes >= 60 ? `${minutes / 60} h` : `${minutes} min`;
    bouton.setAttribute("aria-pressed", "false");
    bouton.setAttribute("data-minutes", String(minutes));
    bouton.addEventListener("click", () => lancer(minutes));
    p.durees.append(bouton);
  }

  const libre = r.doc.createElement("button");
  libre.type = "button";
  libre.className = "wm-ecrire__duree";
  libre.textContent = "à moi de dire";
  libre.setAttribute("data-wm-ecrire-libre", "");
  libre.addEventListener("click", () => {
    const dit = globalThis.prompt("Combien de minutes ?", "90");
    if (dit === null) return;
    lancer(Number(dit));
  });
  p.durees.append(libre);

  // ── seule ou avec les autres, et le chat (0192) ──────────────────

  const avec = r.doc.querySelector<HTMLElement>("[data-wm-ecrire-avec]");
  for (const b of avec?.querySelectorAll<HTMLButtonElement>("[data-wm-ecrire-qui]") ?? []) {
    b.addEventListener("click", () => {
      ensemble = b.dataset.wmEcrireQui === "ensemble";
      for (const o of avec?.querySelectorAll("[data-wm-ecrire-qui]") ?? []) {
        o.setAttribute("aria-pressed", String(o === b));
      }
    });
  }
  const hoteDuChat = r.doc.querySelector<HTMLElement>("[data-wm-ecrire-chat]");
  if (hoteDuChat !== null) {
    chat = poserLeChat({
      doc: r.doc,
      hote: hoteDuChat,
      acces: r.acces,
      jeton: r.jeton,
      joueurId: r.joueurId,
      maintenant: horloge,
      sprintEnCours: () => sprintCommun,
      rejoindre: (s) => {
        if (session !== null && sprintCommun === null) {
          //  UN SPRINT SEULE EN COURS cède la place : on ne court pas
          //  deux chronos à la fois.
          session = null;
          dejaDemarree = false;
        }
        commencerEnsemble(s, Math.round((s.finLe - s.debutLe) / 60000));
      },
    });
    //  LE CHAT EN FOCUS : « tu peux écrire dans le chat pendant le
    //  sprint, mais en mode focus on le voit pas » (28 décembre). Le
    //  focus coupe tout, donc il est fermé ; ce bouton l'ouvre à côté
    //  de la page, et le choix est retenu.
    const reglages = r.doc.querySelector("[data-wm-ecrire-focus-reglages]");
    if (reglages !== null) {
      const CLEF_CHAT = "wm.ecrire.chat-en-focus";
      const b = r.doc.createElement("button");
      b.type = "button";
      b.className = "wm-carnet__bouton";
      b.dataset.wmEcrireFocusChat = "";
      const montrer = (oui: boolean) => {
        p.section.toggleAttribute("data-wm-focus-chat", oui);
        b.textContent = oui ? "Cacher le chat" : "Voir le chat";
        b.setAttribute("aria-expanded", String(oui));
      };
      let ouvert = false;
      try {
        ouvert = localStorage.getItem(CLEF_CHAT) === "oui";
      } catch { /* navigation privée */ }
      montrer(ouvert);
      b.addEventListener("click", () => {
        const oui = !p.section.hasAttribute("data-wm-focus-chat");
        montrer(oui);
        try {
          localStorage.setItem(CLEF_CHAT, oui ? "oui" : "non");
        } catch { /* tant pis */ }
        if (oui) void chat?.relire();
      });
      reglages.insertBefore(b, reglages.querySelector("[data-wm-ecrire-sortir]"));
    }
  } else if (avec !== null) avec.hidden = true;

  // ── et on charge ─────────────────────────────────────────────────

  //  ── ON NE CHARGE QU'EN OUVRANT L'ONGLET, ET UNE SEULE FOIS ──────
  //
  //  La note du carnet dit « un seul appel au chargement » et « changer
  //  d'onglet ne déclenche aucune requête ». Les brouillons tiennent la
  //  première règle et s'écartent de la seconde, exprès :
  //
  //  · les prendre dans l'appel du carnet ferait descendre trois textes
  //    de RP — plusieurs kilo-octets — à chaque ouverture, pour
  //    quelqu'un qui vient regarder son équipe ;
  //  · et il faut qu'ils soient FRAIS : un brouillon écrit sur le
  //    téléphone il y a une heure ne doit pas revenir d'avant.
  //
  //  Donc une requête, la première fois qu'on ouvre Écrire, et plus
  //  jamais ensuite. C'est mesuré dans les deux sens.
  let charge = false;
  const charger = () => {
    if (charge) return;
    charge = true;
    void (async () => {
      const lus = await lireLesBrouillons(r.acces, r.jeton);
      if (lus !== null) brouillons = lus;
      ouvrirLaPlace(brouillons[0]?.place ?? 1);
    })();
    //  LES DESTINATIONS SONT DES FICHIERS STATIQUES, mes RP une
    //  requête de deux colonnes : les deux arrivent avec les
    //  brouillons, et l'écran se repeint quand ils sont là.
    void (async () => {
      const [d, rp] = await Promise.all([
        lireLesDestinations(r.racine),
        lireMesRp(r.acces, r.jeton),
      ]);
      destinations = d;
      mesRp = rp;
      peindreOu();
    })();
    //  LES CHIFFRES VIENNENT AVEC LES BROUILLONS, à la première
    //  ouverture d'Écrire et pas au chargement du carnet : qui ne vient
    //  jamais écrire n'a pas à payer la requête. Le bloc est déjà peint
    //  sans eux — une page qui attend le réseau pour montrer ses quatre
    //  lignes ressemble à une page cassée.
    void objectifs.relire();
  };

  peindreLesPlaces();
  peindreLaTete();
  //  LES MODÈLES SE BRANCHENT À PART, ET NE PEUVENT PAS FAIRE TOMBER
  //  L'ÉDITEUR : voir `brancherLesModeles`.
  montrerLeVolet = brancherLesVolets(r);
  brancherLesModeles(r, p, montrerLeVolet);
  for (const lien of r.doc.querySelectorAll('[data-wm-carnet-onglet="ecrire"]')) {
    lien.addEventListener("click", charger);
  }
  if (globalThis.location?.hash === "#ecrire") charger();

  return true;
}

// ── LES MODÈLES DE RP ──────────────────────────────────────────────
//
//  « Quand on écrit, faudrait des modèles de rp. Et aussi, permettre aux
//  gens de sauvegarder leurs propres modèles de rp. » — 23 novembre.
//
//  ── POURQUOI PAS DANS `pieces()` ───────────────────────────────────
//
//  Parce que `pieces()` ARRÊTE TOUT quand une pièce manque, et c'est la
//  bonne règle pour l'éditeur : la leçon du 3 novembre est qu'une page
//  plus vieille que le script laissait un écran muet, et on cherchait la
//  panne ailleurs.
//
//  Mais un onglet Écrire SANS modèles marche très bien, et une page pas
//  encore recollée est l'état normal pendant quelques jours — Callista
//  colle ses pages à la main. Y mettre les modèles aurait fait tomber
//  l'éditeur entier pour un menu déroulant absent. Ils se branchent
//  donc à part, et leur absence ne dit rien à personne.

type Modele = {
  readonly id: string;
  readonly nom: string;
  readonly corps: string;
  /** Vrai quand `joueur_id` est nul : un modèle du forum. On ne le
   *  supprime pas, et la base le refuserait de toute façon. */
  readonly duForum: boolean;
};

export function lireLesModeles(brut: unknown): Modele[] {
  if (!Array.isArray(brut)) return [];
  const sortie: Modele[] = [];
  for (const l of brut) {
    const o = l as Record<string, unknown>;
    const id = typeof o.id === "string" ? o.id : "";
    const nom = typeof o.nom === "string" ? o.nom.trim() : "";
    const corps = typeof o.corps === "string" ? o.corps : "";
    //  UN MODÈLE SANS CORPS N'EST PAS UN MODÈLE, et un sans nom ne se
    //  choisit pas dans un menu. On le laisse plutôt que de l'afficher
    //  vide.
    if (id === "" || nom === "" || corps === "") continue;
    sortie.push({ id, nom, corps, duForum: o.joueur_id === null });
  }
  //  CEUX DU FORUM D'ABORD, puis les siens, chacun par ordre
  //  alphabétique : on cherche « le modèle de présentation » dans la
  //  première moitié et « mon intro » dans la seconde.
  return sortie.sort((a, b) =>
    a.duForum === b.duForum ? a.nom.localeCompare(b.nom, "fr") : (a.duForum ? -1 : 1)
  );
}

/*  ── LES TROIS VOLETS ──────────────────────────────────────────────

    « Peut-être faire un onglet "Modèles" […] Il faudrait aussi un
    onglet pour les Brouillons, ce serait mieux. » — 1er décembre.

    DE VRAIS ONGLETS ARIA, donc les flèches déplacent le focus et un
    seul bouton est atteignable au clavier à la fois (`tabindex="-1"`
    sur les autres) : c'est le motif du W3C, et c'est ce que les
    lecteurs d'écran annoncent comme « onglet 2 sur 3 ».

    ILS NE TOUCHENT PAS À L'ADRESSE. Les onglets du carnet, eux, sont
    dans le `#hash` — on partage « mon carnet, onglet Écrire ». Mais
    « Écrire, volet Modèles » n'est pas un endroit où l'on envoie
    quelqu'un, et le mettre dans l'adresse casserait le retour arrière
    du navigateur pour un gain nul.  */
function brancherLesVolets(r: Reglages): (lequel: string) => void {
  const doc = r.doc;
  const onglets = [...doc.querySelectorAll<HTMLButtonElement>("[data-wm-ecrire-onglet]")];
  const volets = [...doc.querySelectorAll<HTMLElement>("[data-wm-ecrire-volet]")];
  if (onglets.length === 0 || volets.length === 0) return () => {};

  const montrer = (lequel: string): void => {
    for (const o of onglets) {
      const sien = o.dataset.wmEcrireOnglet === lequel;
      o.setAttribute("aria-selected", String(sien));
      o.tabIndex = sien ? 0 : -1;
    }
    for (const v of volets) v.hidden = v.dataset.wmEcrireVolet !== lequel;
  };

  onglets.forEach((o, i) => {
    o.addEventListener("click", () => montrer(o.dataset.wmEcrireOnglet ?? "texte"));
    o.addEventListener("keydown", (e) => {
      const pas = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      if (pas === 0) return;
      e.preventDefault();
      const suivant = onglets[(i + pas + onglets.length) % onglets.length];
      montrer(suivant.dataset.wmEcrireOnglet ?? "texte");
      suivant.focus();
    });
  });

  montrer("texte");
  return montrer;
}

/*  ── LES MODÈLES, EN LISTE ET PLUS EN MENU ─────────────────────────

    « Pour les modèles, en terme d'UX, c'est pas fou. » — 1er décembre.

    CE QUI N'ALLAIT PAS : un `<select>` de noms dans un `<details>`
    fermé, au-dessus du texte. On choisissait un nom sans voir ce
    qu'il y avait dedans, on insérait pour découvrir, et on annulait
    à la main. Un modèle de RP fait vingt lignes — c'est précisément
    la chose qu'on veut lire avant de la poser.

    MAINTENANT : un volet à soi, un modèle par ligne, son texte
    visible, et deux gestes par modèle — le poser dans le brouillon,
    ou le copier pour s'en servir ailleurs.  */
function brancherLesModeles(
  r: Reglages,
  p: Pieces,
  montrerLeVolet: (lequel: string) => void,
): void {
  const doc = r.doc;
  const q = <T extends HTMLElement>(s: string) => doc.querySelector<T>(s);
  const liste = q("[data-wm-ecrire-modeles-liste]");
  const vide = q("[data-wm-ecrire-modeles-vide]");
  const nom = q<HTMLInputElement>("[data-wm-ecrire-modele-nom]");
  const garder = q("[data-wm-ecrire-garder-modele]");
  const dit = q("[data-wm-ecrire-modele-dit]");
  const versModeles = q("[data-wm-ecrire-vers-modeles]");
  const ongletModeles = q('[data-wm-ecrire-onglet="modeles"]');
  if (liste === null || vide === null || nom === null || garder === null || dit === null) {
    return;
  }

  let modeles: Modele[] = [];

  //  ── ELLE S'APPELLE `rest` ET PAS `appeler`, ET CE N'EST PAS DU
  //     GOÛT ────────────────────────────────────────────────────────
  //
  //  LE GARDE-FOU N° 38 M'A ATTRAPÉ : il relève tous les
  //  `appeler("<nom>")` du dépôt et vérifie que `<nom>` est bien une
  //  fonction déclarée dans une migration. Mon aide appelait une TABLE
  //  par son chemin REST, pas une fonction par son nom — et sous le nom
  //  `appeler`, elle disait au garde-fou que `rp_modele` était une
  //  fonction SQL manquante. Le nom `rest` est celui que `rp.ts`
  //  emploie déjà pour exactement ce geste.
  const rest = (chemin: string, options: RequestInit = {}) =>
    fetch(`${r.acces.url}/rest/v1/${chemin}`, {
      ...options,
      credentials: "omit",
      headers: {
        apikey: r.acces.clePubliable,
        Authorization: `Bearer ${r.jeton}`,
        ...enTeteDuMembre(),
        "Content-Type": "application/json",
        ...(options.headers ?? {}),
      },
    }).catch(() => null);

  const bouton = (texte: string, clic: () => void): HTMLButtonElement => {
    const b = doc.createElement("button");
    b.type = "button";
    b.className = "wm-carnet__bouton";
    b.textContent = texte;
    b.addEventListener("click", clic);
    return b;
  };

  // ── poser un modèle dans le brouillon ────────────────────────────
  //
  //  À L'ENDROIT DU CURSEUR, ET ON N'EFFACE RIEN. Remplacer le texte
  //  serait le geste le plus simple à écrire et le pire à subir : on
  //  insère un modèle APRÈS avoir commencé, pour ajouter un en-tête,
  //  et un remplacement effacerait ce qu'on venait d'écrire.
  const poser = (m: Modele): void => {
    const champ = p.corps;
    //  LA PAGE MISE EN FORME D'ABORD : elle pose le modèle là où était
    //  son curseur. En mode code, c'est le textarea, comme avant.
    //  Le volet du texte d'abord : une page cachée ne reçoit rien.
    const atelier = atelierDe(champ);
    if (atelier !== null && !atelier.enCode()) {
      montrerLeVolet("texte");
      if (atelier.inserer(m.corps)) {
        dit.textContent = `« ${m.nom} » posé dans ton brouillon.`;
        return;
      }
    }
    const debut = champ.selectionStart ?? champ.value.length;
    const fin = champ.selectionEnd ?? debut;
    champ.value = champ.value.slice(0, debut) + m.corps + champ.value.slice(fin);
    //  LE CURSEUR SE POSE APRÈS CE QU'ON VIENT D'INSÉRER.
    champ.selectionStart = champ.selectionEnd = debut + m.corps.length;
    //  `input` À LA MAIN : une écriture par script n'en émet pas, et
    //  c'est lui qui déclenche le compteur de mots et l'enregistrement.
    champ.dispatchEvent(new Event("input", { bubbles: true }));
    dit.textContent = `« ${m.nom} » posé dans ton brouillon.`;
    //  ON RAMÈNE AU TEXTE : poser un modèle, c'est vouloir écrire
    //  dessus. Rester sur la liste obligerait à revenir à la main.
    montrerLeVolet("texte");
    champ.focus();
  };

  const copier = (m: Modele, b: HTMLButtonElement): void => {
    //  LE PRESSE-PAPIERS PEUT REFUSER — il demande un contexte sûr et
    //  un geste de l'utilisateur, et certains navigateurs le bloquent
    //  quand même. Le repli sélectionne le texte : le joueur fait
    //  Ctrl-C, ce qui marche partout.
    const fini = (mot: string): void => {
      b.textContent = mot;
      setTimeout(() => (b.textContent = "Copier"), 1500);
    };
    navigator.clipboard?.writeText(m.corps)
      .then(() => fini("Copié"))
      .catch(() => {
        const zone = doc.querySelector<HTMLElement>(
          `[data-wm-modele-corps="${CSS.escape(m.id)}"]`,
        );
        if (zone === null) {
          fini("Refusé");
          return;
        }
        const r2 = doc.createRange();
        r2.selectNodeContents(zone);
        const sel = doc.getSelection();
        sel?.removeAllRanges();
        sel?.addRange(r2);
        fini("À copier");
      });
  };

  const oter = (m: Modele): void => {
    void (async () => {
      const reponse = await rest(`rp_modele?id=eq.${encodeURIComponent(m.id)}`, {
        method: "DELETE",
        headers: { Prefer: "return=minimal" },
      });
      if (reponse === null || !reponse.ok) {
        dit.textContent = "Ce modèle n'a pas pu être supprimé.";
        return;
      }
      modeles = modeles.filter((x) => x.id !== m.id);
      dit.textContent = `« ${m.nom} » supprimé.`;
      peindre();
    })();
  };

  const peindre = (): void => {
    liste.textContent = "";
    vide.hidden = modeles.length !== 0;
    for (const m of modeles) {
      const li = doc.createElement("li");
      li.className = "wm-ecrire__modele";

      const tete = doc.createElement("div");
      tete.className = "wm-ecrire__modele-tete";
      const titre = doc.createElement("p");
      titre.className = "wm-ecrire__modele-nom";
      titre.textContent = m.nom;
      tete.append(titre);
      //  LE MODÈLE DU FORUM EST MARQUÉ : sinon on ne sait pas pourquoi
      //  la moitié de la liste ne se supprime pas.
      if (m.duForum) {
        const marque = doc.createElement("span");
        marque.className = "wm-ecrire__modele-marque";
        marque.textContent = "du forum";
        tete.append(marque);
      }

      //  LE CORPS EN `textContent`, JAMAIS EN `innerHTML` : c'est du
      //  texte que des joueurs ont écrit, et la base ne le regarde
      //  pas. La 0067 le dit déjà pour l'éditeur ; ça vaut pour
      //  l'aperçu.
      const corps = doc.createElement("pre");
      corps.className = "wm-ecrire__modele-corps";
      corps.dataset.wmModeleCorps = m.id;
      corps.textContent = m.corps;

      const gestes = doc.createElement("div");
      gestes.className = "wm-ecrire__modele-gestes";
      gestes.append(bouton("Poser dans mon brouillon", () => poser(m)));
      const bCopier = bouton("Copier", () => copier(m, bCopier));
      gestes.append(bCopier);
      //  LE BOUTON DE SUPPRESSION N'EXISTE QUE SUR LES SIENS. Le
      //  montrer grisé sur un modèle du forum apprendrait à se méfier
      //  de l'écran, et la base le refuserait de toute façon.
      if (!m.duForum) gestes.append(bouton("Supprimer", () => oter(m)));

      li.append(tete, corps, gestes);
      liste.append(li);
    }
  };

  garder.addEventListener("click", () => {
    const titre = nom.value.trim().slice(0, 60);
    const corps = p.corps.value;
    if (titre === "") {
      dit.textContent = "Il me faut un nom pour ce modèle.";
      return;
    }
    if (corps.trim() === "") {
      dit.textContent = "Ton texte est vide : il n'y a rien à garder.";
      return;
    }
    //  LA BORNE EST CELLE DE LA BASE (8 000 signes, contrainte de la
    //  0067) : couper ici donnerait un modèle tronqué sans le dire, et
    //  refuser est plus honnête.
    if (corps.length > 8000) {
      dit.textContent = "Ce texte est trop long pour un modèle (8 000 signes au plus).";
      return;
    }
    void (async () => {
      //  ── `on_conflict` EST OBLIGATOIRE, ET C'EST CE QUI MANQUAIT ──
      //
      //  `merge-duplicates` SUR (joueur_id, nom) : garder deux fois
      //  sous le même nom REMPLACE. Sans `?on_conflict=joueur_id,nom`,
      //  PostgREST résout sur la clé primaire — un `gen_random_uuid()`
      //  qui ne collisionne jamais —, donc l'upsert se comporte comme
      //  un insert et la seconde sauvegarde lève sur l'unicité.
      const reponse = await rest("rp_modele?on_conflict=joueur_id,nom", {
        method: "POST",
        headers: { Prefer: "resolution=merge-duplicates,return=representation" },
        body: JSON.stringify({ joueur_id: r.joueurId, nom: titre, corps }),
      });
      if (reponse === null || !reponse.ok) {
        //  CE QUE LA BASE A DIT, ET PAS SEULEMENT « ça n'a pas
        //  marché » : une table absente (migration pas encore montée)
        //  et un texte refusé ne se réparent pas du même geste.
        const motif = await reponse?.json().then(
          (e) => (typeof e?.message === "string" ? e.message : null),
        ).catch(() => null) ?? null;
        dit.textContent = motif === null
          ? "Ce modèle n'a pas pu être gardé."
          : `Ce modèle n'a pas pu être gardé : ${motif}`;
        return;
      }
      //  ON RELIT CE QUE LA BASE A RENDU plutôt que de reconstruire la
      //  ligne : c'est elle qui tient l'identifiant, et un identifiant
      //  inventé rendrait « Supprimer » inopérant jusqu'au
      //  rechargement.
      const rendus = lireLesModeles(await reponse.json().catch(() => null));
      modeles = [
        ...modeles.filter((m) => m.duForum || m.nom !== titre),
        ...rendus.map((m) => ({ ...m, duForum: false })),
      ];
      modeles = lireLesModeles(modeles.map((m) => ({
        id: m.id,
        nom: m.nom,
        corps: m.corps,
        joueur_id: m.duForum ? null : r.joueurId,
      })));
      nom.value = "";
      dit.textContent = `« ${titre} » gardé.`;
      peindre();
    })();
  });

  versModeles?.addEventListener("click", () => {
    montrerLeVolet("modeles");
    ongletModeles?.focus();
  });

  //  ── ON NE LIT QU'À LA PREMIÈRE OUVERTURE DU VOLET ────────────────
  //
  //  Un joueur sur dix s'en sert : charger la liste à chaque visite de
  //  l'onglet Écrire ajouterait une requête pour un volet que personne
  //  n'ouvre.
  let charge = false;
  const lire = (): void => {
    if (charge) return;
    charge = true;
    void (async () => {
      const reponse = await rest("rp_modele?select=id,nom,corps,joueur_id&order=nom");
      if (reponse === null || !reponse.ok) {
        dit.textContent = "Les modèles n'ont pas pu être lus.";
        return;
      }
      modeles = lireLesModeles(await reponse.json().catch(() => null));
      peindre();
    })();
  };
  ongletModeles?.addEventListener("click", lire);
  versModeles?.addEventListener("click", lire);

  peindre();
}
