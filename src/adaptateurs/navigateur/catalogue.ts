/// <reference lib="dom" />
// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/catalogue.ts
//
//  Les fichiers de données que le navigateur lit : la liste des zones,
//  et l'index des noms d'espèce. Les mêmes que le serveur lit — il n'y
//  a qu'une source, et c'est le dépôt.
//
//  Il en lisait un troisième jusqu'au 15 octobre — `faune/<forumId>.json`,
//  pour le menu des lieux. Voir plus bas.
//
//  ── LA RACINE SE DÉDUIT, ELLE NE SE CODE PAS ─────────────────────────
//
//  Le script est servi depuis `…/wild-mystery@<branche>/js/wild-mystery.js`.
//  Les données sont à côté, sous `…/data/`. On prend donc l'adresse du
//  script lui-même et on remonte d'un cran : la branche, le commit, le
//  dépôt — tout suit automatiquement.
//
//  Coder l'adresse en dur marcherait aujourd'hui et mentirait au premier
//  changement de branche, exactement comme le hash l'a fait pour le
//  template. On ne refait pas la même erreur deux jours de suite.
//
//  ── UNE PANNE DE RÉSEAU N'EST PAS UNE PANNE DE PAGE ──────────────────
//
//  Tout rend une valeur vide plutôt que de lever. Sans les données, il
//  manque un bouton ; avec une exception, c'est le thème, le masquage des
//  marqueurs et tout le reste qui tombent.
// ════════════════════════════════════════════════════════════════════

import { type ZoneDuNavigateur, zonesDepuis } from "../../navigateur/zone.ts";

/** Ce dont la barre a besoin pour se poser. */
export interface Catalogue {
  zones(): Promise<readonly ZoneDuNavigateur[]>;
  /** Le nom français d'une espèce, ou `null` si on ne le connaît pas.
   *
   *  `null` et pas « Espèce 42 » : un nom inventé dans un bilan a l'air
   *  d'une donnée, et le joueur le recopierait dans une contestation.
   *  L'appelant décide quoi afficher à la place. */
  nomEspece(especeId: number): Promise<string | null>;
}

/** L'index des espèces, tel que `outils/especes.py` l'écrit.
 *
 *  Il ne couvre que les espèces présentes en zone sauvage — c'est
 *  exactement ce qu'une ligne de registre écrite en zone peut nommer. */
export function especesDepuis(donnees: unknown): ReadonlyMap<number, string> {
  const vide = new Map<number, string>();
  if (typeof donnees !== "object" || donnees === null) return vide;
  const brut = (donnees as { especes?: unknown }).especes;
  if (typeof brut !== "object" || brut === null) return vide;

  const index = new Map<number, string>();
  for (const [cle, valeur] of Object.entries(brut as Record<string, unknown>)) {
    const id = Number(cle);
    if (!Number.isInteger(id) || id <= 0) continue;
    if (typeof valeur !== "string" || valeur === "") continue;
    index.set(id, valeur);
  }
  return index;
}

/** L'adresse du dossier `data/`, déduite de celle du script.
 *
 *  Rend null si on n'y arrive pas — page ouverte autrement, script
 *  recopié à la main, `currentScript` indisponible. Dans ce cas la barre
 *  ne se pose pas, ce qui vaut mieux que de la poser au hasard. */
export function racineDesDonnees(adresseDuScript: string | null): string | null {
  if (adresseDuScript === null) return null;
  //  `.../js/wild-mystery.js` → `.../data/`
  const coupe = adresseDuScript.lastIndexOf("/js/");
  if (coupe < 0) return null;
  return `${adresseDuScript.slice(0, coupe)}/data/`;
}

/** L'adresse du dossier `assets/`, déduite de celle du script.
 *
 *  Même coupe que `racineDesDonnees`, et c'est voulu : les deux
 *  dossiers sont frères dans le dépôt, donc ils le restent une fois
 *  servis, quel que soit le CDN. Une seconde racine à régler serait
 *  une seconde occasion de les désaccorder. */
export function racineDesImages(adresseDuScript: string | null): string | null {
  const donnees = racineDesDonnees(adresseDuScript);
  return donnees === null ? null : donnees.replace(/data\/$/, "assets/");
}

/** L'adresse de la racine du dépôt servi.
 *
 *  Elle sert à une seule chose, et c'est `Sprites.adresse` : cette
 *  classe rend soit une URL complète chez PokeAPI, soit un chemin
 *  `assets/…` RELATIF À LA RACINE DU DÉPÔT, parce qu'elle ne sait pas —
 *  et n'a pas à savoir — où le dépôt est servi. Le recollage se fait
 *  ici, dans la couche qui connaît les adresses. */
export function racineDuDepot(adresseDuScript: string | null): string | null {
  const donnees = racineDesDonnees(adresseDuScript);
  return donnees === null ? null : donnees.replace(/data\/$/, "");
}

/** L'adresse de notre propre script, telle que le navigateur la connaît.
 *
 *  `currentScript` n'est renseigné que pendant l'exécution initiale : on
 *  le lit tout de suite, au chargement du module, et pas à la première
 *  requête — qui arrive après un `await` et le trouverait à null. */
export function adresseDuScript(doc: Document): string | null {
  const courant = doc.currentScript;
  if (courant instanceof HTMLScriptElement && courant.src !== "") return courant.src;
  //  Repli : le dernier script de la page qui porte un de nos noms.
  //  LES TROIS, depuis le 2 novembre : les pages autonomes chargent
  //  `annexes.js` ou `carnet.js`, pas `wild-mystery.js`, et le repli ne
  //  les trouvait pas. Il ne sert que si `currentScript` est nul, ce
  //  qui n'arrive pas avec un paquet IIFE — mais un repli qui ne peut
  //  pas réussir sur deux pages sur trois n'est pas un repli.
  const NOTRES = ["/js/wild-mystery.js", "/js/annexes.js", "/js/carnet.js"];
  const notres = Array.from(doc.querySelectorAll<HTMLScriptElement>("script[src]"))
    .filter((s) => NOTRES.some((n) => s.src.includes(n)));
  return notres.length > 0 ? notres[notres.length - 1].src : null;
}

type Recuperateur = (url: string) => Promise<unknown>;

/** Récupère et décode, et rend `null` sur le moindre accroc. */
async function parDefaut(url: string): Promise<unknown> {
  const reponse = await fetch(url, { credentials: "omit" });
  if (!reponse.ok) return null;
  return await reponse.json();
}

export class CatalogueDistant implements Catalogue {
  readonly #racine: string;
  readonly #recuperer: Recuperateur;
  //  Deux modules peuvent demander les mêmes données sur une même page :
  //  on ne retélécharge pas. La promesse est mise en cache, pas son
  //  résultat, pour que deux appels simultanés ne fassent qu'une requête.
  #zones: Promise<readonly ZoneDuNavigateur[]> | null = null;
  #especes: Promise<ReadonlyMap<number, string>> | null = null;

  constructor(racine: string, recuperer: Recuperateur = parDefaut) {
    this.#racine = racine;
    this.#recuperer = recuperer;
  }

  async #lire(chemin: string): Promise<unknown> {
    try {
      return await this.#recuperer(`${this.#racine}${chemin}`);
    } catch {
      //  Réseau coupé, CDN en panne, JSON tronqué : il manquera un
      //  bouton, et c'est tout.
      return null;
    }
  }

  zones(): Promise<readonly ZoneDuNavigateur[]> {
    this.#zones ??= this.#lire("zones.json").then(zonesDepuis);
    return this.#zones;
  }

  //  `lieuxDe` A DISPARU LE 15 OCTOBRE. Le navigateur ne lit plus du
  //  tout `faune/<forumId>.json` : la barre d'actions n'a plus de menu à
  //  remplir, et les tables ne concernent que le serveur. C'est un
  //  aller-retour réseau de moins au chargement d'un sujet de zone — le
  //  fichier pèse de 7 à 28 Ko.

  async nomEspece(especeId: number): Promise<string | null> {
    //  Un seul fichier pour les 444 espèces : on le prend en entier, une
    //  fois, plutôt qu'une requête par identifiant. Un bilan en nomme
    //  volontiers une dizaine.
    this.#especes ??= this.#lire("especes.json").then(especesDepuis);
    return (await this.#especes).get(especeId) ?? null;
  }
}

/** Le forum de la page : son gabarit s'il le dit, son fil d'Ariane
 *  sinon.
 *
 *  ── LE GABARIT LE DIT, DEPUIS LE 22 OCTOBRE ─────────────────────────
 *
 *  `viewforum_body` porte `{FORUM_ID}` — le gabarit d'origine s'en sert
 *  déjà pour son menu « Plus ! ». Notre `viewforum_body.nouveau.html`
 *  le recopie dans `data-wm-forum`, et c'est une source exacte là où le
 *  fil d'Ariane est une lecture.
 *
 *  LE REPLI RESTE, ET IL SERT TOUS LES JOURS : les pages de sujet
 *  (`viewtopic_body`) n'ont pas cet attribut, et c'est là que la barre
 *  d'actions et le module de bilan travaillent.
 *
 *  RELEVÉ SUR LE FORUM le 3 octobre : `.sub-header-path` porte la suite
 *  des forums parents, du plus général au plus précis. **Le DERNIER est
 *  celui du sujet** — « Zones Palier 1 » puis « Forêt Marécageuse ».
 *  Prendre le premier donnerait le forum de palier, qui n'est pas une
 *  zone, et la barre ne se poserait jamais. */
/** Les deux endroits où le fil d'Ariane peut vivre.
 *
 *  `.sub-header-path` est celui de ModernBB, en haut de page. Le
 *  30 octobre au soir, `viewtopic_body` l'a descendu tout en bas dans
 *  `.wm-sujet__ariane` — « en bas, le fil d'Ariane ».
 *
 *  LES DEUX SONT LUS, ET CE N'EST PAS DE LA PRUDENCE : les autres
 *  pages — un forum, une zone, une recherche — gardent celui de
 *  ModernBB, et seul le sujet a le nôtre. Un seul sélecteur voudrait
 *  dire choisir laquelle des deux familles de pages perd sa bannière.
 *
 *  LE HARNAIS L'A ATTRAPÉ : après le déplacement, le bandeau de zone
 *  ne se posait plus du tout sur une page de sujet, parce que le
 *  module ne trouvait plus de quel forum il parlait. */
const LES_DEUX_FILS = [".sub-header-path", ".wm-sujet__ariane"];

/** Le sélecteur du fil d'Ariane, avec ce qu'on cherche dedans.
 *
 *  UNE FONCTION ET PAS UNE CHAÎNE, et c'est un bug payé : la première
 *  version était `".sub-header-path, .wm-sujet__ariane"`, et les
 *  appelants écrivaient `FIL + " a.nav"`. Collé ainsi, le sélecteur
 *  devient `.sub-header-path, .wm-sujet__ariane a.nav` — le suffixe
 *  ne s'applique qu'à la DERNIÈRE branche, et la première rend le
 *  conteneur au lieu de ses liens. La flèche de retour d'une zone
 *  pointait donc sur le fil entier. Le harnais l'a vu tout de suite. */
export const FIL_D_ARIANE = ".sub-header-path, .wm-sujet__ariane";

export function filDAriane(dedans = ""): string {
  return LES_DEUX_FILS.map((s) => (dedans === "" ? s : `${s} ${dedans}`)).join(", ");
}

/** Le forum d'une page de réponse — `/post?f=7&mode=newtopic`.
 *
 *  ── L'ADRESSE D'ABORD, ET C'EST UN DÉFAUT PAYÉ ──────────────────────
 *
 *  « Quand je veux poster ma fiche de présentation, j'ai pas le
 *  formulaire » — 23 novembre.
 *
 *  Le formulaire de la fiche demandait son forum à `forumDeLaPage`,
 *  qui ne sait lire QUE le fil d'Ariane. Sur `/post`, le numéro du
 *  forum est **dans l'adresse** — c'est même la seule chose qui dit
 *  dans quel forum on s'apprête à écrire — et rien ne promet que
 *  Forumactif y serve un fil d'Ariane.
 *
 *  Demander au fil ce que l'adresse dit déjà, c'était faire dépendre
 *  le formulaire d'un élément de page dont on n'avait pas besoin.
 *
 *  LE FIL RESTE EN REPLI, et il sert vraiment : en édition
 *  (`/post?p=123&mode=editpost`) il n'y a pas de `f`, et le fil est
 *  alors la seule source. */
export function forumDeLAdresse(recherche: string): number | null {
  const f = new URLSearchParams(recherche).get("f") ?? "";
  //  `^\d+$` ET PAS `Number()` : `Number(" 7 ")` rend 7, `Number("")`
  //  rend 0, et `parseInt("7a")` rend 7. Aucun des trois n'est un
  //  numéro de forum, et le dernier ferait poser le formulaire sur un
  //  forum qui n'est pas celui-là.
  return /^\d+$/.test(f) ? Number(f) : null;
}

export function forumDuPost(recherche: string, doc: Document): number | null {
  return forumDeLAdresse(recherche) ?? numeroDuFormulaire(doc, "f") ?? forumDeLaPage(doc);
}

/** Le forum (`f`) ou le sujet (`t`) que le formulaire renverra.
 *
 *  APRÈS « PRÉVISUALISER », L'ADRESSE EST `/post` TOUT COURT : « la barre
 *  pour lancer un pokémon ou une fouille disparaît » (30 décembre). Le
 *  formulaire, lui, porte toujours ces deux champs cachés : sans eux,
 *  Forumactif ne saurait pas où poster. En édition ils n'y sont pas. */
export function numeroDuFormulaire(doc: Document, nom: "f" | "t"): number | null {
  const v = doc.querySelector<HTMLInputElement>(`form[name="post"] input[name="${nom}"]`)
    ?.value ?? "";
  return /^[1-9]\d*$/.test(v) ? Number(v) : null;
}

export function forumDeLaPage(doc: Document): number | null {
  const dit = doc.querySelector<HTMLElement>("[data-wm-forum]")?.dataset.wmForum ?? "";
  if (/^\d+$/.test(dit)) return Number(dit);

  const liens = Array.from(
    doc.querySelectorAll<HTMLAnchorElement>(filDAriane("a[href]")),
  );
  for (let i = liens.length - 1; i >= 0; i--) {
    const trouve = /^\/f(\d+)-/.exec(liens[i].getAttribute("href") ?? "");
    if (trouve !== null) return Number(trouve[1]);
  }
  return null;
}
