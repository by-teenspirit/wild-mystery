/// <reference lib="dom" />
// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/rp.ts
//
//  COUVERT PAR : outils/carnet.mjs — le tableau, les filtres, l'état
//  qu'on pose, et la carte « prévue » qu'on ajoute.
//
//  LE TABLEAU EST REMPLI PAR LA RELÈVE. Cette page lit, filtre, et
//  écrit DEUX colonnes : `etat` et `ordre`. Ce n'est pas une politesse
//  — le droit PostgreSQL ne lui en accorde pas plus (0037), et un
//  PATCH sur le titre se fait refuser par la base.
// ════════════════════════════════════════════════════════════════════

import { enTeteDuMembre } from "./auth-supabase.ts";
import type { ConfigSupabase } from "./registre.ts";
import { aNommer, ligneEnAttente, lignesDepuis } from "../../navigateur/bilan.ts";
import { rubriquesEnAttente } from "../../application/bilan.ts";
import { cumuler, type LigneRegistre } from "../../domaine/cloture.ts";
import { especesDepuis } from "./catalogue.ts";
import {
  adresseDuSujet,
  etatVu,
  FAMILLE_ZONE,
  familleDuForum,
  type LigneDeRp,
  MOTS,
  partagerLesRp,
  rangerLesRp,
  sujetDeLAdresse,
  type TableDesForums,
} from "../../navigateur/tableau-des-rp.ts";
import {
  estUneVoixDuJeu,
  ETATS_DU_RESTE,
  initiales,
  type Lieu,
  lieuDuRp,
  MOTS_DU_TOUR,
  plie,
  type Projet,
  quandEnMots,
  rangerParAttente,
  tonJeu,
  tourDuRp,
  type Tri,
  trierLesRp,
  TRIS,
  trouveDansLeProjet,
  trouveDansLeRp,
} from "../../navigateur/mes-rp-attente.ts";

export type ReglagesRp = {
  readonly doc: Document;
  readonly acces: ConfigSupabase;
  readonly jeton: string;
  readonly joueurId: string;
  readonly pseudo: string;
  //  LA RACINE DES DONNÉES, pour `carte.json`, `forums.json` et
  //  `especes.json` — les fichiers qui donnent son tag à un RP et un
  //  nom à une espèce. Facultative : sans elle, les cartes s'affichent
  //  sans tag, et rien d'autre ne change.
  readonly racine?: string | null;
  //  ── CE QUE LE DASHBOARD VIENT CHERCHER ICI ──────────────────────
  //
  //  « un bloc de notif si quelqu'un a répondu a ma fiche de liens, à
  //  mon rp » — 3 décembre. Les lignes qui le disent sont celles-ci,
  //  et les relire ailleurs ferait une sixième requête pour une
  //  réponse qu'on a déjà.
  //
  //  APPELÉ À CHAQUE PEINTURE, donc aussi après un changement d'état
  //  ou une suppression : le bloc suit sans rien savoir du tableau.
  readonly surLesLignes?: (lignes: readonly LigneDeRp[]) => void;
  //  LES POKÉMON DE LA PERSONNE, pour nommer l'expérience du récap.
  //
  //  LE MODULE POSÉ DANS LE SUJET NE PEUT PAS LES NOMMER : il ne
  //  connaît que des identifiants, et `joueur` n'est lisible que par
  //  son propriétaire — c'est la bonne politique. Ici, on EST chez
  //  soi : le carnet les a déjà en main, sans une requête de plus.
  //
  //  Facultatifs : sans eux, `ligneEnAttente` écrit « ton Pokémon »,
  //  ce qui est vrai et lisible.
  readonly pokemon?: readonly PokemonNomme[];
};

/** Juste ce qu'il faut d'un Pokémon pour l'écrire dans un récap.
 *
 *  PAS `PokemonDuCarnet` : ce fichier n'a pas besoin du niveau, du
 *  sexe ni de la boîte, et un type large ici obligerait l'appelant à
 *  tout donner pour afficher un nom. */
export type PokemonNomme = {
  readonly id: string;
  readonly surnom: string | null;
  readonly especeId: number;
};

/** Le tag d'un forum, lu une fois au chargement.
 *
 *  DEUX FICHIERS, PARCE QU'IL Y A DEUX VÉRITÉS : `carte.json` sait ce
 *  qu'est un lieu de Rhode — zone, ville, ligue — et c'est lui qui
 *  décide, puisque c'est lui qui dessine la carte. `forums.json` ne
 *  porte que ce qui n'est pas un lieu : le reste du monde, le voyage
 *  dans le temps, le Messenger. Recopier les vingt-six premiers dans
 *  le second ferait deux listes pour une même vérité. */
async function lireLesForums(
  racine: string | null | undefined,
  lieux?: Map<number, Lieu>,
): Promise<TableDesForums> {
  if (racine === undefined || racine === null || racine === "") return {};
  const lire = async (nom: string): Promise<unknown> => {
    const reponse = await fetch(`${racine}${nom}`, { credentials: "omit" }).catch(() => null);
    if (reponse === null || !reponse.ok) return null;
    return await reponse.json().catch(() => null);
  };
  const [carte, forums] = await Promise.all([lire("carte.json"), lire("forums.json")]);
  const mots = (forums as { mots?: Record<string, string> } | null)?.mots ?? {};
  const table: Record<number, string> = {};
  for (const l of (carte as { lieux?: unknown[] } | null)?.lieux ?? []) {
    const o = l as { forumId?: unknown; type?: unknown; nom?: unknown; image?: unknown };
    if (typeof o.forumId !== "number" || typeof o.type !== "string") continue;
    const mot = mots[o.type];
    if (mot !== undefined) table[o.forumId] = mot;
    //  0173 · LES LIEUX ET LEUR PHOTO, pour les cartes et l'ajout. La
    //  photo n'est gardée que si elle est en https.
    if (lieux !== undefined && typeof o.nom === "string") {
      const image = typeof o.image === "string" && o.image.startsWith("https://")
        ? o.image
        : "";
      lieux.set(o.forumId, { forumId: o.forumId, nom: o.nom, image, type: o.type });
    }
  }
  for (const f of (forums as { hors_carte?: unknown[] } | null)?.hors_carte ?? []) {
    const o = f as { forumId?: unknown; type?: unknown };
    if (typeof o.forumId !== "number" || typeof o.type !== "string") continue;
    const mot = mots[o.type];
    if (mot !== undefined) table[o.forumId] = mot;
  }
  return table;
}

//  L'ORDRE EST CELUI DE CALLISTA, 20 novembre : « la première colonne :
//  prévu. et ensuite, en cours. » Ce qui n'a pas commencé d'abord, ce
//  qui vit ensuite, et ce qui s'est arrêté à la fin.
//
//  `solo` EST UNE COLONNE ET PAS UNE DÉDUCTION : le jeu poste lui-même
//  dans les sujets de zone sauvage, donc compter les participants
//  rangerait toutes les fouilles hors du solo (0058).
/** Les noms d'espèces, lus une fois.
 *
 *  LE MÊME FICHIER QUE LE MODULE DU SUJET — `especes.json`, 444
 *  espèces — et pris en entier : un récap en nomme volontiers une
 *  dizaine, et une requête par identifiant serait dix allers-retours
 *  pour le même fichier. */
async function lireLesEspeces(
  racine: string | null | undefined,
): Promise<ReadonlyMap<number, string>> {
  if (racine === undefined || racine === null || racine === "") return new Map();
  const reponse = await fetch(`${racine}especes.json`, { credentials: "omit" })
    .catch(() => null);
  if (reponse === null || !reponse.ok) return new Map();
  return especesDepuis(await reponse.json().catch(() => null));
}

const ETATS: readonly { readonly clef: string; readonly mot: string }[] = [
  { clef: "prevu", mot: "prévu" },
  { clef: "en-cours", mot: "en cours" },
  { clef: "solo", mot: "solo" },
  { clef: "en-pause", mot: "en pause" },
  //  ── LE SIXIÈME, DEPUIS LE 23 NOVEMBRE ────────────────────────────
  //
  //  « Il faudrait aussi une colonne abandonné. »
  //
  //  ABANDONNÉ N'EST PAS EN-PAUSE, et c'est pour ça qu'il faut un mot
  //  de plus plutôt qu'un usage détourné : une pause est un RP qu'on
  //  reprendra, un abandon un RP qu'on ne reprendra pas. Le joueur sait
  //  lequel est lequel ; le code, non.
  //
  //  IL EST AVANT « clôturé » parce que l'ordre de cette liste EST
  //  l'ordre des colonnes, et qu'on lit de l'intention vers la fin : du
  //  prévu au clos, en passant par ce qui s'est arrêté.
  { clef: "abandonne", mot: "abandonné" },
  { clef: "cloture", mot: "clôturé" },
];

async function rest(
  r: ReglagesRp,
  chemin: string,
  options: RequestInit = {},
): Promise<{ ok: boolean; corps: unknown }> {
  const reponse = await fetch(`${r.acces.url}/rest/v1/${chemin}`, {
    credentials: "omit",
    ...options,
    headers: {
      apikey: r.acces.clePubliable,
      Authorization: `Bearer ${r.jeton}`,
      ...enTeteDuMembre(),
      "Content-Type": "application/json",
      Accept: "application/json",
      ...(options.headers ?? {}),
    },
  }).catch(() => null);
  if (reponse === null || !reponse.ok) {
    console.error("wm/rp :", chemin, "→", reponse?.status);
    return { ok: false, corps: null };
  }
  const corps = reponse.status === 204 ? null : await reponse.json().catch(() => null);
  return { ok: true, corps };
}

/** Une ligne de `rp_projet`, ou `null` si elle est illisible. */
function projetDepuis(brut: unknown): Projet | null {
  if (typeof brut !== "object" || brut === null) return null;
  const o = brut as Record<string, unknown>;
  if (typeof o.id !== "string" || typeof o.titre !== "string") return null;
  return {
    id: o.id,
    titre: o.titre,
    lieu: typeof o.lieu === "number" ? o.lieu : null,
    note: typeof o.note === "string" ? o.note : "",
    avec: Array.isArray(o.avec) ? o.avec.filter((x): x is string => typeof x === "string") : [],
  };
}

export function poserLesRp(r: ReglagesRp): boolean {
  const doc = r.doc;
  const attente = doc.querySelector<HTMLElement>("[data-wm-rp-attente]");
  const compte = doc.querySelector("[data-wm-rp-compte]");
  const dit = doc.querySelector("[data-wm-rp-dit]");
  if (attente === null || compte === null || dit === null) {
    console.error("wm/rp : la page n'a pas toutes ses pièces");
    return false;
  }

  //  LES DEUX TABLES SONT VIDES TANT QU'ELLES N'ONT PAS RÉPONDU, et la
  //  page se peint quand même : un tag qui manque ou un compagnon qui
  //  n'est pas encore là n'empêche pas de lire ses RP.
  let forums: TableDesForums = {};
  const compagnons = new Map<number, string[]>();
  //  ── LES GENS QU'ON ATTEND, TAPÉS À LA MAIN ───────────────────────
  //
  //  « Si la personne n'a pas encore répondu, faudrait pouvoir les
  //  rajouter manuellement. » — 23 novembre.
  //
  //  DEUX SOURCES, ET C'EST VOULU : `rp_participant` dit qui a POSTÉ,
  //  un fait du forum ; `rp_invite` dit qui J'ATTENDS, une annotation
  //  qui peut être fausse. Les fondre en une seule table aurait fait
  //  d'une intention un fait.
  const invites = new Map<number, string[]>();
  /** Les colonnes que le joueur a cachées.
   *
   *  ── UN ENSEMBLE DES CACHÉES, PAS DES MONTRÉES ────────────────────
   *
   *  C'est le même choix que le `default true` de la base, et pour la
   *  même raison : au premier affichage, avant que la lecture réponde,
   *  cet ensemble est VIDE — donc tout est montré. Un ensemble des
   *  montrées serait vide aussi, et la page s'ouvrirait sans aucune
   *  colonne pendant un aller-retour réseau. */
  const cachees = new Set<string>();
  /** Les deux listes fondues, sans moi et sans doublon.
   *
   *  SANS MOI : la relève range TOUS les participants, y compris celui
   *  qui lit, et l'afficher ferait « avec Jake » sur le carnet de Jake.
   *
   *  SANS DOUBLON, ET LA CASSE NE COMPTE PAS : quand l'invité finit par
   *  poster, la relève l'écrit dans `rp_participant` et il serait là
   *  deux fois. Comparer en minuscules, parce que « Erin » et « erin »
   *  sont la même personne pour qui a tapé le nom.
   *
   *  L'INVITÉ NE S'EFFACE PAS TOUT SEUL quand le fait le rejoint : c'est
   *  au joueur de le retirer. Effacer son annotation parce qu'elle s'est
   *  réalisée serait effacer ce qu'il avait écrit. */
  const avecQui = (sujetId: number): string[] => {
    const vus = new Set<string>([r.pseudo.trim().toLowerCase()]);
    const sortie: string[] = [];
    for (const p of [...(compagnons.get(sujetId) ?? []), ...(invites.get(sujetId) ?? [])]) {
      const clef = p.trim().toLowerCase();
      if (clef === "" || vus.has(clef)) continue;
      vus.add(clef);
      sortie.push(p.trim());
    }
    return sortie;
  };
  //  LES NOMS DE COLONNES, par clé d'état. Vide au départ : une
  //  colonne sans entrée porte son mot par défaut.
  const noms = new Map<string, string>();

  //  LE BLOC DES SMS EST FACULTATIF : une page collée avant le
  //  20 novembre ne l'a pas, et le reste doit marcher quand même. Les
  //  conversations restent alors dans le tableau, comme avant.
  const sms = doc.querySelector<HTMLElement>("[data-wm-rp-sms]");
  const smsBloc = doc.querySelector<HTMLElement>("[data-wm-rp-sms-bloc]");
  const smsCompte = doc.querySelector<HTMLElement>("[data-wm-rp-sms-compte]");

  const tableau = doc.querySelector<HTMLElement>("[data-wm-rp-tableau]");
  if (tableau === null) {
    console.error("wm/rp : la page n'a pas le tableau");
    return false;
  }

  let lignes: LigneDeRp[] = [];
  /** Vrai dès que la table a répondu. Déclaré ici, tout en haut, parce
   *  que `peindre` le lit et qu'il tourne bien avant `charger`. */
  let tableLue = false;
  let vue = "attente";
  //  ── 0173 · CE QUE LA VUE « PAR CE QUI M'ATTEND » LIT EN PLUS ──────
  const lieux = new Map<number, Lieu>();
  /** L'avatar par pseudo en minuscules ; absent = des initiales. */
  const avatars = new Map<string, string>();
  /** Le brouillon de chaque sujet : son nombre de mots. */
  const brouillons = new Map<number, number>();
  let projets: Projet[] = [];
  let cherche = "";
  let tri: Tri = "defaut";
  /** Les parties du reste qu'on a ouvertes. */
  const ouvertes = new Set<string>();

  /** Poser un état, d'où qu'il vienne — du menu ou d'un dépôt.
   *
   *  LE MÊME CHEMIN POUR LES DEUX : glisser est un raccourci, pas une
   *  seconde façon d'écrire. Deux chemins qui écrivent la même chose
   *  finissent par ne plus écrire la même chose. */
  const poserLEtat = async (sujetId: number, etat: string): Promise<boolean> => {
    const fait = await rest(r, `rp?sujet_id=eq.${sujetId}`, {
      method: "PATCH",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({ etat }),
    });
    if (!fait.ok) {
      dit.textContent = "Cet état n'a pas pu être enregistré.";
      return false;
    }
    lignes = lignes.map((x) => (x.sujetId === sujetId ? { ...x, etat } : x));
    peindre();
    return true;
  };

  /** Écrire le nom qu'on donne à une colonne.
   *
   *  UN UPSERT ET PAS UN PATCH : la première fois qu'on renomme, la
   *  ligne n'existe pas. `merge-duplicates` fait les deux cas en une
   *  requête, sans avoir à demander d'abord si elle est là. */
  const poserLeNom = async (clef: string, nom: string): Promise<void> => {
    const fait = await rest(r, "rp_colonne", {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify({ joueur_id: r.joueurId, etat: clef, nom }),
    });
    if (!fait.ok) {
      dit.textContent = "Ce nom de colonne n'a pas pu être enregistré.";
      return;
    }
    noms.set(clef, nom);
    peindre();
  };

  /** Rendre à une colonne son mot par défaut.
   *
   *  ON EFFACE LA LIGNE AU LIEU D'Y ÉCRIRE LE MOT PAR DÉFAUT : le jour
   *  où un mot change dans `ETATS`, une colonne jamais renommée doit
   *  suivre, et une ligne qui recopie l'ancien mot ne suivrait pas. */
  const oublierLeNom = async (clef: string): Promise<void> => {
    const fait = await rest(
      r,
      `rp_colonne?joueur_id=eq.${r.joueurId}&etat=eq.${clef}`,
      { method: "DELETE", headers: { Prefer: "return=minimal" } },
    );
    if (!fait.ok) {
      dit.textContent = "Ce nom de colonne n'a pas pu être effacé.";
      return;
    }
    noms.delete(clef);
    peindre();
  };

  //  ── L'AFFICHAGE EN GRAND ────────────────────────────────────────
  //
  //  UN SEUL DIALOGUE POUR TOUTES LES CARTES, rempli à l'ouverture :
  //  cinquante dialogues dans la page, un par RP, feraient cinquante
  //  champs de texte dans l'ordre de tabulation pour un seul ouvert.
  const grand = doc.querySelector<HTMLDialogElement>("[data-wm-rp-grand]");
  const g = (quoi: string): HTMLElement | null =>
    grand?.querySelector<HTMLElement>(`[data-wm-rp-grand-${quoi}]`) ?? null;

  //  ── CE QUE LA CLÔTURE VERSERAIT ─────────────────────────────────
  //
  //  « Ce serait cool aussi d'avoir un récap pour les rps des zones
  //  sauvages de ce qu'on va récupérer si on clôture le sujet (rp solo
  //  et à plusieurs). » — 20 novembre.
  //
  //  LE CUMUL EST CELUI DU DOMAINE, PAS UN SECOND CALCUL. `cumuler`
  //  rejoue le registre dans l'ordre des messages : une ball trouvée au
  //  message 3 peut être lancée au message 7, et seul l'ordre le dit.
  //  Recompter ici donnerait deux vérités pour le même sujet, et la
  //  nôtre serait la fausse le jour où une règle change.
  //
  //  « SOLO ET À PLUSIEURS » SE RÈGLE TOUT SEUL : on ne garde que les
  //  lignes à son nom. Un RP à trois montre donc ce que la personne
  //  toucherait, elle, et pas le butin de la table.
  //
  //  UNE SEULE ESPÈCE DE CACHE : les noms d'espèces, qui sont un
  //  fichier. Le registre, lui, est relu à chaque ouverture — il bouge
  //  à chaque message posté, et un récap d'hier serait pire que pas de
  //  récap.
  let lesEspeces: Promise<ReadonlyMap<number, string>> | null = null;

  const nomsDObjets = async (ids: readonly number[]): Promise<ReadonlyMap<number, string>> => {
    const index = new Map<number, string>();
    //  `in.()` SUR UNE LISTE VIDE EST UNE ERREUR CÔTÉ POSTGREST, d'où
    //  ce retour avant la requête.
    if (ids.length === 0) return index;
    const lu = await rest(r, `objet?id=in.(${ids.join(",")})&select=id,nom`);
    if (!Array.isArray(lu.corps)) return index;
    for (const o of lu.corps as Record<string, unknown>[]) {
      const id = Number(o.id);
      const nom = String(o.nom ?? "");
      if (Number.isInteger(id) && nom !== "") index.set(id, nom);
    }
    return index;
  };

  const peindreLeButin = async (sujetId: number): Promise<void> => {
    const bloc = g("butin");
    const ou = g("butin-liste");
    if (bloc === null || ou === null) return;
    bloc.hidden = true;
    ou.textContent = "";

    const lu = await rest(
      r,
      `registre?sujet_id=eq.${sujetId}` +
        `&select=joueur_id,message_id,type,charge&order=message_id.asc`,
    );
    //  LE SUJET A PU CHANGER PENDANT LA REQUÊTE : on a rouvert une
    //  autre carte avant que celle-ci réponde. Sans ce test, le récap
    //  d'un sujet s'écrit dans le dialogue d'un autre.
    if (grand?.getAttribute("data-wm-rp-grand-sujet") !== String(sujetId)) return;
    if (!lu.ok) return;

    const miennes: LigneRegistre[] = lignesDepuis(lu.corps)
      .filter((x) => x.joueurId === r.joueurId)
      .map((x) => x.ligne);
    if (miennes.length === 0) return;

    const quoi = aNommer(cumuler(miennes));
    lesEspeces ??= lireLesEspeces(r.racine);
    const [especes, objets] = await Promise.all([lesEspeces, nomsDObjets(quoi.objets)]);
    if (grand?.getAttribute("data-wm-rp-grand-sujet") !== String(sujetId)) return;

    const pokemon = new Map<string, { nom: string; especeId: number }>();
    for (const p of r.pokemon ?? []) {
      //  LE SURNOM D'ABORD, puis le nom d'espèce : c'est l'ordre dans
      //  lequel la personne reconnaît son Pokémon.
      pokemon.set(p.id, {
        nom: p.surnom ?? especes.get(p.especeId) ?? "ton Pokémon",
        especeId: p.especeId,
      });
    }

    const rubriques = rubriquesEnAttente(
      ligneEnAttente(r.pseudo, miennes, { especes, objets, pokemon }),
    );
    if (rubriques.length === 0) return;

    for (const rub of rubriques) {
      const li = doc.createElement("li");
      li.className = "wm-rp__butin-ligne";
      const quoiDit = doc.createElement("span");
      quoiDit.className = "wm-rp__butin-etiquette";
      quoiDit.textContent = rub.etiquette;
      const valeur = doc.createElement("span");
      valeur.className = "wm-rp__butin-valeur";
      valeur.textContent = rub.valeur;
      li.append(quoiDit, valeur);
      ou.append(li);
    }
    bloc.hidden = false;
  };

  /** La liste des gens qu'on attend, avec une croix sur chacun.
   *
   *  ── ON N'Y MET QUE LES INVITÉS, PAS LES PARTICIPANTS RELEVÉS ─────
   *
   *  La ligne « avec … » au-dessus montre déjà les deux fondus. Ici, ce
   *  sont les seuls qu'on peut RETIRER : on n'efface pas quelqu'un qui a
   *  posté, ce serait nier un fait du forum. Une croix qui ne marche
   *  qu'une fois sur deux apprend à se méfier de l'écran.
   *
   *  ET CELUI QUI A FINI PAR POSTER RESTE AFFICHÉ ICI, avec sa croix :
   *  c'est le joueur qui décide de ranger son annotation, pas nous.
   *  Elle est devenue redondante, elle n'est pas devenue fausse. */
  const peindreLesInvites = (sujetId: number): void => {
    const ou = g("invites");
    if (ou === null) return;
    ou.textContent = "";
    const miens = invites.get(sujetId) ?? [];
    if (miens.length === 0) {
      const vide = doc.createElement("li");
      vide.className = "wm-rp__invites-vide";
      //  UN MOT PLUTÔT QU'UNE LISTE VIDE : « personne pour l'instant »
      //  se lit, un blanc laisse croire que ça n'a pas chargé.
      vide.textContent = "Personne d'ajouté pour l'instant.";
      ou.append(vide);
      return;
    }
    for (const pseudo of miens) {
      const li = doc.createElement("li");
      li.className = "wm-rp__invite";
      const mot = doc.createElement("span");
      mot.textContent = pseudo;
      const oter = doc.createElement("button");
      oter.type = "button";
      oter.className = "wm-rp__invite-oter";
      oter.setAttribute("data-wm-rp-desinviter", pseudo);
      oter.append(doc.createTextNode("×"));
      const ditOter = doc.createElement("span");
      ditOter.className = "wm-carnet__hors-ecran";
      ditOter.textContent = `Retirer ${pseudo}`;
      oter.append(ditOter);
      oter.addEventListener("click", () => {
        void (async () => {
          //  LE PSEUDO EST DANS L'ADRESSE, donc il s'échappe : un nom
          //  avec une virgule ou un espace casserait la requête, et
          //  « Jean-Luc, dit Jango » est un pseudo possible.
          const fait = await rest(
            r,
            `rp_invite?sujet_id=eq.${sujetId}&pseudo=eq.${encodeURIComponent(pseudo)}`,
            { method: "DELETE", headers: { Prefer: "return=minimal" } },
          );
          if (!fait.ok) return;
          invites.set(sujetId, (invites.get(sujetId) ?? []).filter((x) => x !== pseudo));
          peindreLesInvites(sujetId);
          peindre();
        })();
      });
      li.append(mot, oter);
      ou.append(li);
    }
  };

  const ouvrirEnGrand = (sujetId: number): void => {
    const l = lignes.find((x) => x.sujetId === sujetId);
    if (grand === null || l === undefined) return;

    const titre = g("titre");
    if (titre instanceof HTMLAnchorElement) {
      titre.textContent = l.titre === "" ? `Sujet ${l.sujetId}` : l.titre;
      titre.href = adresseDuSujet(l.sujetId, l.dernierMessage);
    }

    const lieu = g("lieu");
    if (lieu !== null) {
      lieu.textContent = "";
      const famille = familleDuForum(l.forumId, forums);
      if (famille !== null) {
        const tag = doc.createElement("span");
        tag.className = "wm-rp__tag";
        tag.setAttribute("data-wm-rp-tag", famille);
        tag.textContent = famille;
        lieu.append(tag);
      }
      if (l.forumNom !== "") {
        const ou = doc.createElement("span");
        ou.className = "wm-rp__carte-ou";
        ou.textContent = l.forumNom;
        lieu.append(ou);
      }
    }

    const avec = g("avec");
    if (avec !== null) {
      const qui = avecQui(l.sujetId);
      avec.textContent = qui.length === 0 ? "" : `avec ${qui.join(", ")}`;
      avec.hidden = qui.length === 0;
    }

    peindreLesInvites(l.sujetId);

    const extrait = g("extrait");
    if (extrait !== null) {
      extrait.textContent = l.extrait;
      extrait.hidden = l.extrait === "";
    }

    const champ = g("description");
    if (champ instanceof HTMLTextAreaElement) champ.value = l.description;
    const ditG = g("dit");
    if (ditG !== null) ditG.textContent = "";
    grand.setAttribute("data-wm-rp-grand-sujet", String(sujetId));
    grand.showModal();

    //  ── LE RÉCAP ARRIVE APRÈS, ET LE DIALOGUE N'ATTEND PAS ─────────
    //
    //  Il demande le registre : une requête. Retenir l'ouverture le
    //  temps qu'elle réponde ferait un clic sans effet visible, pour
    //  une ligne qui n'est pas celle qu'on vient chercher.
    //
    //  ET SEULEMENT EN ZONE SAUVAGE : ailleurs, le registre n'a rien à
    //  verser, et la requête serait posée pour rien. Le tag se déduit
    //  du même fichier que celui de la carte, donc les deux disent
    //  toujours la même chose.
    const butin = g("butin");
    if (butin !== null) butin.hidden = true;
    if (familleDuForum(l.forumId, forums) === FAMILLE_ZONE) {
      void peindreLeButin(sujetId);
    }
  };

  if (grand !== null) {
    g("fermer")?.addEventListener("click", () => grand.close());
    const inviter = (): void => {
      const champ = g("invite");
      const sujetId = Number(grand.getAttribute("data-wm-rp-grand-sujet"));
      if (!(champ instanceof HTMLInputElement) || !Number.isInteger(sujetId)) return;
      //  LA BORNE EST CELLE DE LA BASE (40 signes, contrainte de la
      //  0066), et un pseudo vide n'est pas un pseudo.
      const pseudo = champ.value.trim().slice(0, 40);
      const ditG = g("dit");
      if (pseudo === "") {
        if (ditG !== null) ditG.textContent = "Il me faut un pseudo.";
        return;
      }
      //  ── DÉJÀ LÀ ? ON LE DIT, ON NE RÉÉCRIT PAS ────────────────────
      //
      //  La clé primaire de la base refuserait le doublon, et le refus
      //  arriverait sous la forme d'un « ça n'a pas pu être ajouté »
      //  que personne ne comprend. On compare en minuscules, comme
      //  `avecQui` : pour qui tape un nom, « Erin » et « erin » sont la
      //  même personne.
      const bas = pseudo.toLowerCase();
      if ((invites.get(sujetId) ?? []).some((x) => x.toLowerCase() === bas)) {
        if (ditG !== null) ditG.textContent = `${pseudo} y est déjà.`;
        champ.value = "";
        return;
      }
      void (async () => {
        const fait = await rest(r, "rp_invite", {
          method: "POST",
          headers: { Prefer: "return=minimal" },
          body: JSON.stringify({
            joueur_id: r.joueurId,
            sujet_id: sujetId,
            pseudo,
          }),
        });
        if (!fait.ok) {
          if (ditG !== null) ditG.textContent = "Ça n'a pas pu être ajouté.";
          return;
        }
        invites.set(sujetId, [...(invites.get(sujetId) ?? []), pseudo]);
        champ.value = "";
        if (ditG !== null) ditG.textContent = `${pseudo} ajouté.`;
        peindreLesInvites(sujetId);
        //  ET LA CARTE DERRIÈRE SUIT : le « avec … » du tableau et de
        //  la liste lit la même fusion.
        peindre();
      })();
    };
    g("inviter")?.addEventListener("click", inviter);
    //  ENTRÉE VAUT LE BOUTON : on tape un nom, on tape Entrée. Sans ça,
    //  un champ dans un dialogue sans formulaire avale la touche.
    g("invite")?.addEventListener("keydown", (e) => {
      if ((e as KeyboardEvent).key !== "Enter") return;
      e.preventDefault();
      inviter();
    });
    g("garder")?.addEventListener("click", () => {
      const champ = g("description");
      const ditG = g("dit");
      const sujetId = Number(grand.getAttribute("data-wm-rp-grand-sujet"));
      if (!(champ instanceof HTMLTextAreaElement) || !Number.isInteger(sujetId)) return;
      //  LA BORNE EST CELLE DE LA BASE (600 signes, contrainte de la
      //  0059) : couper ici évite un refus que personne ne saurait
      //  lire, et le `maxlength` de la page dit déjà la même chose.
      const description = champ.value.slice(0, 600);
      void (async () => {
        const fait = await rest(r, `rp?sujet_id=eq.${sujetId}`, {
          method: "PATCH",
          headers: { Prefer: "return=minimal" },
          body: JSON.stringify({ description }),
        });
        if (!fait.ok) {
          if (ditG !== null) ditG.textContent = "Ça n'a pas pu être enregistré.";
          return;
        }
        lignes = lignes.map((x) => (x.sujetId === sujetId ? { ...x, description } : x));
        if (ditG !== null) ditG.textContent = "Enregistré.";
        peindre();
      })();
    });
  }

  //  ── ON DEMANDE AVANT D'EFFACER ────────────────────────────────────
  //
  //  « Avoir une boîte de dialogue qui demande si on veut vraiment
  //  supprimer ce rp. » — 23 novembre.
  //
  //  UN `<dialog>` ET PAS `confirm()`. La fenêtre du navigateur sort du
  //  cadre, n'a pas notre typographie, et se fait bloquer par certains
  //  réglages — un geste définitif qui ne demande rien parce que la
  //  question n'a pas pu s'afficher, c'est le pire des deux mondes.
  //
  //  LE TITRE DU RP EST DANS LA QUESTION : « supprimer cette carte ? »
  //  ne dit pas laquelle quand on vient de cliquer sur la mauvaise.
  const confirme = doc.querySelector<HTMLDialogElement>("[data-wm-rp-confirme]");
  let aEffacer: number | null = null;

  const effacerVraiment = (sujetId: number): void => {
    void (async () => {
      const fait = await rest(r, `rp?sujet_id=eq.${sujetId}`, {
        method: "DELETE",
        headers: { Prefer: "return=minimal" },
      });
      //  ON NE RETIRE DE L'ÉCRAN QUE CE QUI EST PARTI DE LA BASE. Sans
      //  ce test, un refus faisait disparaître la carte jusqu'au
      //  rechargement, et le joueur croyait l'avoir effacée.
      if (!fait.ok) {
        dit.textContent = "Cette carte n'a pas pu être retirée.";
        return;
      }
      lignes = lignes.filter((x) => x.sujetId !== sujetId);
      peindre();
    })();
  };

  const demanderAEffacer = (l: LigneDeRp): void => {
    if (confirme === null) {
      //  PAS DE DIALOGUE DANS LA PAGE : on n'efface pas en silence, et
      //  on n'efface pas sans demander non plus. Ce cas n'arrive que si
      //  le markup a été recollé à moitié.
      dit.textContent = "Le dialogue de confirmation manque dans la page.";
      return;
    }
    aEffacer = l.sujetId;
    const quoi = confirme.querySelector("[data-wm-rp-confirme-quoi]");
    if (quoi !== null) {
      quoi.textContent = l.titre === "" ? `Sujet ${l.sujetId}` : `« ${l.titre} »`;
    }
    confirme.showModal();
  };

  if (confirme !== null) {
    confirme.querySelector("[data-wm-rp-confirme-non]")
      ?.addEventListener("click", () => confirme.close());
    confirme.querySelector("[data-wm-rp-confirme-oui]")
      ?.addEventListener("click", () => {
        const sujetId = aEffacer;
        confirme.close();
        //  ON OUBLIE LA CIBLE EN FERMANT : un dialogue réouvert sans
        //  cible effacerait la dernière carte visée, et c'est
        //  exactement le genre de geste qu'on ne peut pas reprendre.
        aEffacer = null;
        if (sujetId !== null) effacerVraiment(sujetId);
      });
    //  ÉCHAP FERME ET OUBLIE AUSSI : `cancel` part avant `close`.
    confirme.addEventListener("close", () => {
      aEffacer = null;
    });
  }

  /** La croix d'une carte, la même dans les deux vues.
   *
   *  ── SUR TOUTES LES COLONNES, DEPUIS LE 23 NOVEMBRE ───────────────
   *
   *  « Peu importe si c'est prévu ou dans une autre colonne. » Elle
   *  n'était que sur les cartes prévues, et la base ne permettait que
   *  celles-là (0037) : la 0066 ouvre les deux.
   *
   *  LA RAISON D'ALORS ÉTAIT BONNE, ET ELLE A CHANGÉ DE SENS : on
   *  n'ajoute qu'une INTENTION, donc on n'effaçait qu'une intention.
   *  Mais la carte n'est pas le sujet — le forum, les messages et le
   *  registre restent, et la relève la remettra si le sujet vit
   *  toujours. On ne disparaît pas d'un RP, on range son carnet. */
  const croix = (l: LigneDeRp): HTMLButtonElement => {
    const oter = doc.createElement("button");
    oter.type = "button";
    oter.className = "wm-rp__croix";
    oter.setAttribute("data-wm-rp-retirer", String(l.sujetId));
    oter.append(doc.createTextNode("×"));
    const ditOter = doc.createElement("span");
    ditOter.className = "wm-carnet__hors-ecran";
    //  LE NOM DANS L'ÉTIQUETTE : six croix identiques dans une colonne
    //  ne se distinguent pas au lecteur d'écran.
    ditOter.textContent = `Retirer « ${l.titre === "" ? `Sujet ${l.sujetId}` : l.titre}` +
      ` » de ton carnet`;
    oter.append(ditOter);
    oter.addEventListener("click", () => demanderAEffacer(l));
    return oter;
  };

  const peindreLeTableau = (
    lesRp: readonly LigneDeRp[],
    lesProjets: readonly Projet[] = [],
  ): void => {
    tableau.textContent = "";
    for (const colonne of ETATS) {
      //  ── CHACUNE SE CACHE, Y COMPRIS LES CLÔTURÉS ─────────────────
      //
      //  « La personne peut afficher les colonnes qu'elle souhaite. » Un
      //  seul chemin pour les six : les clôturés avaient leur
      //  interrupteur à part, et c'était un contrôle de trop dès que le
      //  panneau a existé — voir plus bas.
      if (cachees.has(colonne.clef)) continue;
      const dedans = tri === "defaut"
        ? rangerLesRp(lesRp.filter((l) => l.etat === colonne.clef))
        : trie(lesRp.filter((l) => l.etat === colonne.clef));
      const bloc = doc.createElement("div");
      bloc.className = "wm-rp__colonne";
      bloc.setAttribute("data-wm-rp-colonne", colonne.clef);

      //  ── LE NOM DE LA COLONNE S'ÉCRIT ──────────────────────────
      //
      //  « L'idée était de changer le nom de la colonne, que chacun
      //  puisse la personnaliser. » C'est l'ÉTIQUETTE qui change, pas
      //  la clé : `etat` garde ses cinq mots, le tri ne bouge pas, et
      //  une carte déposée ici écrit toujours `colonne.clef`.
      //
      //  UN BOUTON ET PAS UN CHAMP TOUJOURS OUVERT : cinq champs de
      //  texte en haut du tableau attraperaient le focus à chaque
      //  tabulation, pour un geste qu'on fait une fois.
      const tete = doc.createElement("p");
      tete.className = "wm-rp__colonne-tete";
      const nom = doc.createElement("button");
      nom.type = "button";
      nom.className = "wm-rp__colonne-nom";
      nom.textContent = noms.get(colonne.clef) ?? colonne.mot;
      nom.title = "Renommer cette colonne";
      nom.setAttribute("data-wm-rp-renommer", colonne.clef);
      const nb = doc.createElement("span");
      nb.textContent = String(dedans.length);
      tete.append(nom, nb);
      bloc.append(tete);

      nom.addEventListener("click", () => {
        const champ = doc.createElement("input");
        champ.type = "text";
        champ.className = "wm-rp__colonne-champ";
        champ.maxLength = 24;
        champ.value = nom.textContent ?? "";
        champ.setAttribute("aria-label", "Le nom de cette colonne");
        //  LE VIDE REMET LE NOM D'ORIGINE, et c'est la seule façon de
        //  revenir en arrière sans un second bouton : une colonne sans
        //  ligne dans `rp_colonne` porte son nom par défaut.
        //
        //  UN VERROU, PARCE QUE SORTIR DU CHAMP LE FERME AUSSI :
        //  retirer du document l'élément qui a le focus déclenche
        //  `blur` dans plusieurs navigateurs, donc Entrée écrirait
        //  deux fois sans ce garde-fou.
        let ferme = false;
        const fini = (garder: boolean): void => {
          if (ferme) return;
          ferme = true;
          const mot = champ.value.trim().slice(0, 24);
          champ.replaceWith(nom);
          if (!garder) return;
          if (mot === "" || mot === colonne.mot) void oublierLeNom(colonne.clef);
          else void poserLeNom(colonne.clef, mot);
        };
        champ.addEventListener("keydown", (e) => {
          const touche = (e as KeyboardEvent).key;
          if (touche === "Enter") {
            e.preventDefault();
            fini(true);
          } else if (touche === "Escape") {
            e.preventDefault();
            fini(false);
          }
        });
        champ.addEventListener("blur", () => fini(true));
        nom.replaceWith(champ);
        champ.focus();
        champ.select();
      });

      const projetsIci = colonne.clef === "prevu" ? lesProjets : [];
      //  0173 · UNE COLONNE VIDE SE REPLIE EN BANDE ÉTROITE : elle reste
      //  une cible où déposer, sans prendre la place d'une pleine.
      if (dedans.length === 0 && projetsIci.length === 0) {
        bloc.classList.add("wm-rp__colonne--vide");
        const vide = doc.createElement("p");
        vide.className = "wm-rp__colonne-vide";
        vide.textContent = "—";
        bloc.append(vide);
      }

      for (const l of dedans) {
        const vu = etatVu(l, r.pseudo);
        const lieu = lieuDuRp(l, lieux);
        const carte = doc.createElement("article");
        carte.className = "wm-rp__carte" +
          (l.etat === "prevu" ? " wm-rp__carte--prevu" : "") +
          (l.etat === "cloture" || l.etat === "abandonne" ? " wm-rp__carte--clos" : "");
        carte.draggable = true;
        carte.setAttribute("data-wm-rp-carte", String(l.sujetId));
        if (l.etat !== "prevu") carte.append(photo(lieu, "wm-rp__carte-photo", true));

        const corps = doc.createElement("div");
        corps.className = "wm-rp__carte-corps";
        const titre = doc.createElement("a");
        titre.className = "wm-rp__carte-titre";
        titre.href = adresseDuSujet(l.sujetId, l.dernierMessage);
        titre.textContent = titreDe(l);
        titre.draggable = false;
        corps.append(titre);

        //  LE TAG DE FAMILLE RESTE, pour un forum que la carte ne
        //  dessine pas (le reste du monde, le voyage dans le temps).
        const famille = familleDuForum(l.forumId, forums);
        if (lieu === null && (famille !== null || l.forumNom !== "")) {
          const ou = doc.createElement("p");
          ou.className = "wm-rp__carte-lieu";
          if (famille !== null) {
            const tag = doc.createElement("span");
            tag.className = "wm-rp__tag";
            tag.setAttribute("data-wm-rp-tag", famille);
            tag.textContent = famille;
            ou.append(tag);
          }
          if (l.forumNom !== "") ou.append(el("span", "wm-rp__carte-ou", l.forumNom));
          corps.append(ou);
        }

        const pied = doc.createElement("div");
        pied.className = "wm-rp__carte-pied";
        const avec = avecQui(l.sujetId).filter((p) => !estUneVoixDuJeu(p));
        if (avec.length > 0) {
          const pile = el("span", "wm-rp__pile");
          pile.setAttribute("aria-label", `avec ${avec.join(", ")}`);
          for (const p of avec.slice(0, 3)) pile.append(visage(p));
          pied.append(pile);
        }
        const tour = etiquetteDuTour(l);
        const etiquette = doc.createElement("span");
        etiquette.className = "wm-rp__etat" +
          (vu === "a-moi" || vu === "neuf" ? " wm-rp__etat--a-moi" : "");
        etiquette.textContent = vu === "a-moi" || vu === "neuf"
          ? "à toi"
          : vu === "a-l-autre" && avec.length > 0
          ? `à ${avec[0].split(/\s+/)[0]}`
          : l.etat === "solo"
          ? `solo · ${l.reponses} message${l.reponses > 1 ? "s" : ""}`
          : l.etat === "prevu" && avec.length > 0
          ? `avec ${avec[0].split(/\s+/)[0]}`
          : MOTS[vu];
        //  « À JOUR » / « À RÉPONDRE » sur un RP qui vit ; l'ancienne
        //  pastille reste pour les prévus et les clos.
        pied.append(tour ?? etiquette, loupe(l), croix(l));
        corps.append(pied);
        carte.append(corps);

        carte.addEventListener("dragstart", (e) => {
          (e as DragEvent).dataTransfer?.setData("text/plain", String(l.sujetId));
        });
        bloc.append(carte);
      }
      for (const pr of projetsIci) {
        const carte = el("article", "wm-rp__carte wm-rp__carte--prevu wm-rp__carte--projet");
        carte.setAttribute("data-wm-rp-projet", pr.id);
        const corps = el("div", "wm-rp__carte-corps");
        corps.append(el("span", "wm-rp__carte-titre", pr.titre));
        const pied = el("div", "wm-rp__carte-pied");
        if (pr.avec.length > 0) {
          const pile = el("span", "wm-rp__pile");
          for (const p of pr.avec.slice(0, 3)) pile.append(visage(p));
          pied.append(pile);
        }
        pied.append(el("span", "wm-rp__etat", "sujet à ouvrir"));
        corps.append(pied);
        carte.append(corps);
        bloc.append(carte);
      }

      //  LE DÉPÔT EST UN RACCOURCI, ET LA LISTE RESTE LE CHEMIN SÛR :
      //  glisser-déposer ne marche ni au clavier ni au lecteur
      //  d'écran, et la maquette elle-même demandait « un menu monter
      //  / descendre en repli ». Ici le repli est la vue liste, qui
      //  porte le même menu d'état sur chaque ligne.
      bloc.addEventListener("dragover", (e) => {
        e.preventDefault();
        bloc.setAttribute("data-wm-survol", "");
      });
      bloc.addEventListener("dragleave", () => bloc.removeAttribute("data-wm-survol"));
      bloc.addEventListener("drop", (e) => {
        e.preventDefault();
        bloc.removeAttribute("data-wm-survol");
        const dit = (e as DragEvent).dataTransfer?.getData("text/plain") ?? "";
        const sujetId = Number(dit);
        if (!Number.isInteger(sujetId) || sujetId <= 0) return;
        const avant = lignes.find((l) => l.sujetId === sujetId);
        //  UN DÉPÔT DANS SA PROPRE COLONNE N'ÉCRIT RIEN : sans ce
        //  test, lâcher une carte où on l'a prise ferait une requête
        //  pour ne rien changer.
        if (avant === undefined || avant.etat === colonne.clef) return;
        void poserLEtat(sujetId, colonne.clef);
      });

      tableau.append(bloc);
    }
  };

  /** Les conversations du Messenger, à plat et dans l'ordre.
   *
   *  PAS DE COLONNES, PAS DE MENU D'ÉTAT : on ne met pas un SMS « en
   *  pause ». Ce qu'on veut savoir d'une conversation, c'est avec qui,
   *  qui a parlé en dernier, et quand.
   *
   *  ── ET ELLES NE RESSEMBLENT NI AU TABLEAU NI À LA LISTE ──────────
   *
   *  « Les sms ça pourrait faire partie des deux onglets. Mais faudrait
   *  les afficher autrement. » — 20 novembre. Des vignettes dans une
   *  rangée qui défile, avec LE NOM DE LA PERSONNE EN PREMIER : un fil
   *  s'appelle « Tu es où ? », ce qui ne dit pas à qui on parle. Un RP
   *  se retrouve par son titre, une conversation par son
   *  correspondant.
   *
   *  `rangerLesRp` TRIE COMME AILLEURS : deux listes du même carnet qui
   *  ne rangent pas pareil se lisent comme deux carnets. */
  const peindreLesSms = (lesSms: readonly LigneDeRp[]): void => {
    if (sms === null) return;
    sms.textContent = "";
    //  AUCUNE CONVERSATION, AUCUN BLOC. Un encadré qui dit « rien »
    //  prend la place d'un encadré qui dirait quelque chose, et sur une
    //  page qui a déjà un tableau il se lit comme une panne. Le tuto
    //  dit où elles arriveront.
    if (smsBloc !== null) smsBloc.hidden = lesSms.length === 0;
    if (lesSms.length === 0) return;
    if (smsCompte !== null) {
      smsCompte.textContent = lesSms.length === 1
        ? "Une conversation au Messenger."
        : `${lesSms.length} conversations au Messenger.`;
    }

    for (const l of rangerLesRp(lesSms)) {
      const vu = etatVu(l, r.pseudo);
      const li = doc.createElement("li");
      li.className = "wm-rp__sms-carte";
      li.setAttribute("data-wm-rp-sms-fil", String(l.sujetId));

      //  ── AVEC QUI, EN PREMIER ──────────────────────────────────
      //
      //  Et pas le titre : un fil de SMS s'appelle « Tu es où ? » ou
      //  « Demain, 9 h », ce qui ne dit pas de qui il s'agit. On
      //  retrouve une conversation par la personne, pas par son sujet.
      //  C'est la différence de fond avec un RP, et c'est pour ça que
      //  ces vignettes ne ressemblent pas aux cartes du tableau.
      //
      //  SOI-MÊME EXCLU, même règle que partout : « avec Jake
      //  Dalziel » sur la conversation de Jake ne dit rien.
      //
      //  MAIS PAS LES INVITÉS : un destinataire de conversation est
      //  quelqu'un qui est DANS la conversation, pas quelqu'un qu'on
      //  attend. Ajouter les invités ici dirait « tu parles avec Erin »
      //  à propos d'une personne qui n'a rien reçu.
      const avec = (compagnons.get(l.sujetId) ?? [])
        .filter((p) => p.trim() !== r.pseudo.trim());
      const qui = doc.createElement("p");
      qui.className = "wm-rp__sms-qui";
      qui.textContent = avec.length === 0 ? "Sans destinataire connu" : avec.join(", ");
      li.append(qui);

      const titre = doc.createElement("a");
      titre.className = "wm-rp__sms-titre";
      titre.textContent = l.titre === "" ? `Conversation ${l.sujetId}` : l.titre;
      titre.href = adresseDuSujet(l.sujetId, l.dernierMessage);
      li.append(titre);

      if (l.extrait !== "") {
        const extrait = doc.createElement("p");
        extrait.className = "wm-rp__sms-extrait";
        extrait.textContent = `« ${l.extrait} »`;
        li.append(extrait);
      }

      const pied = doc.createElement("p");
      pied.className = "wm-rp__sms-pied";
      const etiquette = doc.createElement("span");
      etiquette.className = "wm-rp__etat" +
        (vu === "a-moi" || vu === "neuf" ? " wm-rp__etat--a-moi" : "");
      etiquette.textContent = MOTS[vu];
      const quand = doc.createElement("span");
      quand.className = "wm-rp__quand";
      const nb = `${l.reponses} message${l.reponses > 1 ? "s" : ""}`;
      quand.textContent = l.dernierLe === null
        ? nb
        : `${nb} · ${
          new Date(l.dernierLe).toLocaleDateString("fr-FR", {
            day: "numeric",
            month: "short",
          })
        }`;
      pied.append(etiquette, quand);
      li.append(pied);
      sms.append(li);
    }
  };

  // ════════════════════════════════════════════════════════════════
  //  0173 · PAR CE QUI M'ATTEND
  //
  //  « OK tu peux coder » — 26 décembre. Trois parties : à toi
  //  d'écrire, chez les autres, le reste. « Pas de seuil » : rien ne
  //  s'allume avec le temps, chaque RP dit qui a écrit et quand.
  // ════════════════════════════════════════════════════════════════
  const el = <K extends keyof HTMLElementTagNameMap>(
    nom: K,
    classe: string,
    texte = "",
  ): HTMLElementTagNameMap[K] => {
    const e = doc.createElement(nom);
    e.className = classe;
    if (texte !== "") e.textContent = texte;
    return e;
  };

  /** Un visage : l'avatar connu, ou les initiales. */
  const visage = (pseudo: string, classe = ""): HTMLElement => {
    const v = el("span", `wm-rp__visage${classe === "" ? "" : ` ${classe}`}`);
    const adresse = avatars.get(pseudo.trim().toLowerCase());
    if (adresse !== undefined && adresse !== "") {
      const img = doc.createElement("img");
      img.src = adresse;
      img.alt = "";
      img.loading = "lazy";
      v.append(img);
    } else {
      v.textContent = initiales(pseudo);
    }
    v.title = pseudo;
    return v;
  };

  /** La photo du lieu, en fond, avec son nom. */
  const photo = (lieu: Lieu | null, classe: string, avecNom: boolean): HTMLElement => {
    const p = el("span", classe);
    if (lieu !== null && lieu.image !== "") {
      p.style.backgroundImage = `url("${lieu.image.replace(/"/g, "%22")}")`;
    } else {
      p.setAttribute("data-wm-rp-sans-photo", "");
    }
    if (avecNom && lieu !== null) p.append(el("span", "wm-rp__photo-nom", lieu.nom));
    return p;
  };

  const titreDe = (l: LigneDeRp): string => l.titre === "" ? `Sujet ${l.sujetId}` : l.titre;

  /** « À jour » / « À répondre », ou rien pour un RP qui ne vit pas. */
  const etiquetteDuTour = (l: LigneDeRp): HTMLElement | null => {
    const t = tourDuRp(l, r.pseudo);
    if (t === null) return null;
    const e = el("span", `wm-rp__tour wm-rp__tour--${t}`, MOTS_DU_TOUR[t]);
    e.setAttribute("data-wm-rp-tour", t);
    return e;
  };
  const trie = (lignes_: readonly LigneDeRp[]): LigneDeRp[] => trierLesRp(lignes_, tri);

  /** Le menu d'état : le chemin au clavier, sur chaque RP. */
  const menuDEtat = (l: LigneDeRp): HTMLSelectElement => {
    const choix = el("select", "wm-rp__choix");
    choix.setAttribute("aria-label", `L'état de « ${titreDe(l)} »`);
    choix.setAttribute("data-wm-rp-menu", String(l.sujetId));
    for (const e of ETATS) {
      const o = doc.createElement("option");
      o.value = e.clef;
      o.textContent = noms.get(e.clef) ?? e.mot;
      o.selected = e.clef === l.etat;
      choix.append(o);
    }
    choix.addEventListener("change", () => void poserLEtat(l.sujetId, choix.value));
    return choix;
  };

  const loupe = (l: LigneDeRp): HTMLButtonElement => {
    const b = el("button", "wm-rp__carte-loupe");
    b.type = "button";
    b.setAttribute("data-wm-rp-ouvrir", String(l.sujetId));
    b.append(
      doc.createTextNode("⤢"),
      el("span", "wm-carnet__hors-ecran", `Afficher « ${titreDe(l)} » en grand`),
    );
    b.addEventListener("click", () => ouvrirEnGrand(l.sujetId));
    return b;
  };

  /** Le bouton d'infos : une icône, et le mot pour qui écoute la page. */
  const infos = (l: LigneDeRp): HTMLButtonElement => {
    const b = el("button", "wm-rp__infos");
    b.type = "button";
    b.setAttribute("data-wm-rp-ouvrir", String(l.sujetId));
    const svg = doc.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 20 20");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.5");
    for (const d of ["M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z", "M10 9v4.6", "M10 6.3v.1"]) {
      const trait = doc.createElementNS("http://www.w3.org/2000/svg", "path");
      trait.setAttribute("d", d);
      trait.setAttribute("stroke-linecap", "round");
      svg.append(trait);
    }
    b.append(svg, el("span", "wm-carnet__hors-ecran", `Les infos de « ${titreDe(l)} »`));
    b.addEventListener("click", () => ouvrirEnGrand(l.sujetId));
    return b;
  };

  const outils = (l: LigneDeRp): HTMLElement => {
    const o = el("div", "wm-rp__outils");
    o.append(menuDEtat(l), infos(l), croix(l));
    return o;
  };

  /** Le premier partenaire, sans moi et sans la voix du jeu. */
  const partenaire = (l: LigneDeRp): string | null =>
    avecQui(l.sujetId).find((p) => !estUneVoixDuJeu(p)) ?? null;

  const maintenant = (): Date => new Date();

  /** Une carte « à toi d'écrire ». */
  const carteAMoi = (l: LigneDeRp): HTMLElement => {
    const lieu = lieuDuRp(l, lieux);
    const carte = el("article", "wm-rp__urgent");
    carte.setAttribute("data-wm-rp-sujet", String(l.sujetId));
    const bandeau = photo(lieu, "wm-rp__urgent-photo", true);
    const corps = el("div", "wm-rp__urgent-corps");
    const tete = el("div", "wm-rp__urgent-tete");
    const qui = l.dernierAuteur !== "" && !estUneVoixDuJeu(l.dernierAuteur)
      ? l.dernierAuteur
      : (partenaire(l) ?? l.dernierAuteur);
    tete.append(visage(qui === "" ? titreDe(l) : qui, "wm-rp__visage--grand"));
    const mots = el("div", "wm-rp__urgent-mots");
    const titre = el("a", "wm-rp__urgent-titre", titreDe(l));
    titre.href = adresseDuSujet(l.sujetId, l.dernierMessage);
    const ligne = el("p", "wm-rp__urgent-qui");
    if (l.dernierAuteur === "") {
      ligne.textContent = "Personne n'a encore écrit : à toi d'ouvrir.";
    } else {
      ligne.append(el("b", "", l.dernierAuteur));
      const quand = quandEnMots(l.dernierLe, maintenant());
      ligne.append(doc.createTextNode(` a écrit ${quand}`.trimEnd()));
    }
    const tour = etiquetteDuTour(l);
    if (tour !== null) ligne.prepend(tour);
    mots.append(titre, ligne);
    tete.append(mots);
    corps.append(tete);
    if (l.extrait !== "") corps.append(el("p", "wm-rp__urgent-extrait", `« ${l.extrait} »`));
    const gestes = el("div", "wm-rp__urgent-gestes");
    const repondre = el("a", "wm-carnet__bouton wm-carnet__bouton--plein", "Répondre");
    repondre.href = adresseDuSujet(l.sujetId, l.dernierMessage);
    repondre.setAttribute("data-wm-rp-repondre", String(l.sujetId));
    gestes.append(repondre);
    const mots_ = brouillons.get(l.sujetId);
    if (mots_ !== undefined) {
      const b = el("button", "wm-carnet__bouton wm-rp__brouillon");
      b.type = "button";
      b.setAttribute("data-wm-rp-brouillon", String(l.sujetId));
      b.append(
        doc.createTextNode("Mon brouillon "),
        el("small", "", `${mots_} mot${mots_ > 1 ? "s" : ""}`),
      );
      b.addEventListener("click", () => {
        doc.querySelector<HTMLElement>('[data-wm-carnet-onglet="ecrire"]')?.click();
      });
      gestes.append(b);
    }
    gestes.append(outils(l));
    corps.append(gestes);
    carte.append(bandeau, corps);
    return carte;
  };

  /** Une ligne : chez les autres, ou dans le reste. */
  const ligneDeRp = (l: LigneDeRp, sous: string): HTMLElement => {
    const lieu = lieuDuRp(l, lieux);
    const li = el("li", "wm-rp__rang");
    li.setAttribute("data-wm-rp-sujet", String(l.sujetId));
    const images = el("span", "wm-rp__rang-images");
    images.append(photo(lieu, "wm-rp__rang-photo", false));
    const p = partenaire(l);
    if (p !== null) images.append(visage(p));
    const mots = el("div", "wm-rp__rang-mots");
    const titre = el("a", "wm-rp__rang-titre", titreDe(l));
    titre.href = adresseDuSujet(l.sujetId, l.dernierMessage);
    mots.append(
      titre,
      el(
        "span",
        "wm-rp__rang-sous",
        [lieu?.nom ?? l.forumNom, sous]
          .filter((x) => x !== "").join(" · "),
      ),
    );
    const tour = etiquetteDuTour(l);
    if (tour !== null) li.append(images, tour, mots, outils(l));
    else li.append(images, mots, outils(l));
    return li;
  };

  const sousTitre = (l: LigneDeRp): string => {
    const p = partenaire(l);
    const quand = quandEnMots(l.dernierLe, maintenant());
    switch (l.etat) {
      case "prevu":
        return p === null
          ? "prévu, pas encore commencé"
          : `prévu avec ${avecQui(l.sujetId).join(", ")}`;
      case "solo": {
        const nb = `${l.reponses} message${l.reponses > 1 ? "s" : ""}`;
        return quand === "" ? nb : `${nb} · dernier message ${quand}`;
      }
      case "en-pause":
        return quand === "" ? "en pause" : `en pause · dernier message ${quand}`;
      case "abandonne":
        return "abandonné";
      case "cloture":
        return quand === "" ? "clos" : `clos · dernier message ${quand}`;
      default:
        return `${p === null ? "" : `à ${p} · `}tu as écrit ${quand}`.trim();
    }
  };

  /** Un RP sans sujet : son titre, son lieu, ses gens, et « Rattacher ». */
  const ligneDeProjet = (pr: Projet): HTMLElement => {
    const lieu = pr.lieu === null ? null : lieux.get(pr.lieu) ?? null;
    const li = el("li", "wm-rp__rang wm-rp__rang--projet");
    li.setAttribute("data-wm-rp-projet", pr.id);
    const images = el("span", "wm-rp__rang-images");
    images.append(photo(lieu, "wm-rp__rang-photo", false));
    if (pr.avec.length > 0) images.append(visage(pr.avec[0]));
    const mots = el("div", "wm-rp__rang-mots");
    mots.append(
      el("span", "wm-rp__rang-titre", pr.titre),
      el(
        "span",
        "wm-rp__rang-sous",
        [
          lieu?.nom ?? "",
          pr.avec.length > 0 ? `prévu avec ${pr.avec.join(", ")}` : "prévu",
          "le sujet n'existe pas encore",
        ].filter((x) => x !== "").join(" · "),
      ),
    );
    if (pr.note !== "") mots.append(el("span", "wm-rp__rang-note", pr.note));
    const o = el("div", "wm-rp__outils");
    const rattacher = el("button", "wm-carnet__bouton", "Rattacher");
    rattacher.type = "button";
    rattacher.setAttribute("data-wm-rp-rattacher", pr.id);
    rattacher.addEventListener("click", () => {
      if (li.querySelector(".wm-rp__rattache") !== null) return;
      const zone = el("div", "wm-rp__rattache");
      const champ = el("input", "");
      champ.type = "text";
      champ.placeholder = "L'adresse du sujet";
      champ.setAttribute("aria-label", `L'adresse du sujet de « ${pr.titre} »`);
      champ.setAttribute("data-wm-rp-rattacher-adresse", pr.id);
      const ok = el("button", "wm-carnet__bouton wm-carnet__bouton--plein", "Relier");
      ok.type = "button";
      ok.addEventListener("click", () => void rattacherLeProjet(pr, champ.value));
      champ.addEventListener("keydown", (e) => {
        if ((e as KeyboardEvent).key === "Enter") void rattacherLeProjet(pr, champ.value);
      });
      zone.append(champ, ok);
      mots.append(zone);
      champ.focus();
    });
    const oter = el("button", "wm-rp__croix", "×");
    oter.type = "button";
    oter.setAttribute("data-wm-rp-projet-retirer", pr.id);
    oter.append(el("span", "wm-carnet__hors-ecran", `Retirer « ${pr.titre} »`));
    oter.addEventListener("click", () => void retirerLeProjet(pr));
    o.append(rattacher, oter);
    li.append(images, mots, o);
    return li;
  };

  const tetePartie = (titre: string, nombre: number | null, dit_: string): HTMLElement => {
    const t = el("div", "wm-rp__partie-tete");
    t.append(el("h2", "wm-rp__partie-titre", titre));
    if (nombre !== null) t.append(el("span", "wm-rp__nombre", String(nombre)));
    if (dit_ !== "") t.append(el("span", "", dit_));
    return t;
  };

  const peindreLAttente = (
    lesRp: readonly LigneDeRp[],
    lesProjets: readonly Projet[],
  ): void => {
    attente.textContent = "";
    const range = rangerParAttente(lesRp, r.pseudo);
    //  LE TRI CHOISI S'APPLIQUE DANS CHAQUE PARTIE ; « par défaut » garde
    //  l'ordre du fil (le plus ancien d'abord chez toi, le plus récent
    //  chez les autres).
    const r_ = tri === "defaut" ? range : {
      aMoi: trie(range.aMoi),
      chezLesAutres: trie(range.chezLesAutres),
      reste: {
        "prevu": trie(range.reste.prevu),
        "solo": trie(range.reste.solo),
        "en-pause": trie(range.reste["en-pause"]),
        "abandonne": trie(range.reste.abandonne),
        "cloture": trie(range.reste.cloture),
      },
    };

    const partieAMoi = el("section", "wm-rp__partie");
    partieAMoi.setAttribute("data-wm-rp-partie", "a-moi");
    partieAMoi.append(
      tetePartie(
        "À toi d'écrire",
        r_.aMoi.length,
        r_.aMoi.length > 1 && tri === "defaut" ? "le plus ancien d'abord" : "",
      ),
    );
    if (r_.aMoi.length === 0) {
      partieAMoi.append(el("p", "wm-rp__calme", "Personne ne t'attend."));
    } else {
      const grille = el("div", "wm-rp__urgents");
      for (const l of r_.aMoi) grille.append(carteAMoi(l));
      partieAMoi.append(grille);
    }
    attente.append(partieAMoi);

    if (r_.chezLesAutres.length > 0) {
      const partie = el("section", "wm-rp__partie");
      partie.setAttribute("data-wm-rp-partie", "chez-les-autres");
      partie.append(
        tetePartie("Chez les autres", null, `${r_.chezLesAutres.length} · à eux d'écrire`),
      );
      const ul = el("ul", "wm-rp__rangs");
      for (const l of r_.chezLesAutres) ul.append(ligneDeRp(l, sousTitre(l)));
      partie.append(ul);
      attente.append(partie);
    }

    //  « DANS LE FIL, CACHE PAS LES RPS SOLO » — 26 décembre. Ils ont
    //  leur partie, visible, après « chez les autres » : personne ne les
    //  attend, mais ils vivent.
    if (r_.reste.solo.length > 0) {
      const partie = el("section", "wm-rp__partie");
      partie.setAttribute("data-wm-rp-partie", "solo");
      partie.append(tetePartie("En solo", null, String(r_.reste.solo.length)));
      const ul = el("ul", "wm-rp__rangs");
      for (const l of r_.reste.solo) ul.append(ligneDeRp(l, sousTitre(l)));
      partie.append(ul);
      attente.append(partie);
    }

    const partieReste = el("section", "wm-rp__partie");
    partieReste.setAttribute("data-wm-rp-partie", "reste");
    partieReste.append(tetePartie("Le reste", null, ""));
    const plis = el("div", "wm-rp__plis");
    const contenus: HTMLElement[] = [];
    for (const clef of ETATS_DU_RESTE) {
      if (clef === "solo") continue;
      const dedans = r_.reste[clef];
      const n = dedans.length + (clef === "prevu" ? lesProjets.length : 0);
      if (n === 0) continue;
      const ouvert = ouvertes.has(clef) || cherche.trim() !== "";
      const pli = el("button", "wm-rp__pli");
      pli.type = "button";
      pli.setAttribute("data-wm-rp-pli", clef);
      pli.setAttribute("aria-expanded", ouvert ? "true" : "false");
      const mot = noms.get(clef) ?? ETATS.find((e) => e.clef === clef)?.mot ?? clef;
      pli.append(
        doc.createTextNode(mot.charAt(0).toUpperCase() + mot.slice(1) + " "),
        el("em", "", String(n)),
      );
      pli.addEventListener("click", () => {
        if (ouvertes.has(clef)) ouvertes.delete(clef);
        else ouvertes.add(clef);
        peindre();
      });
      plis.append(pli);
      if (ouvert) {
        const ul = el("ul", "wm-rp__rangs");
        ul.setAttribute("data-wm-rp-reste", clef);
        for (const l of dedans) ul.append(ligneDeRp(l, sousTitre(l)));
        if (clef === "prevu") {
          const lesP = tri === "alpha"
            ? [...lesProjets].sort((a, b) =>
              a.titre.localeCompare(b.titre, "fr", { sensitivity: "base" })
            )
            : lesProjets;
          for (const pr of lesP) ul.append(ligneDeProjet(pr));
        }
        contenus.push(ul);
      }
    }
    if (plis.childElementCount === 0) {
      partieReste.append(el("p", "wm-rp__calme", "Rien d'autre pour l'instant."));
    } else {
      partieReste.append(plis, ...contenus);
    }
    attente.append(partieReste);
  };

  const jeuBloc = doc.querySelector<HTMLElement>("[data-wm-rp-jeu-bloc]");
  const jeu = doc.querySelector<HTMLElement>("[data-wm-rp-jeu]");
  const peindreLeJeu = (lesRp: readonly LigneDeRp[]): void => {
    if (jeu === null || jeuBloc === null) return;
    jeu.textContent = "";
    jeuBloc.hidden = lesRp.length === 0;
    if (lesRp.length === 0) return;
    const j = tonJeu(lesRp, avecQui, lieux);
    const tuile = (chiffre: string, mot: string, clef: string): HTMLElement => {
      const t = el("div", "wm-rp__tuile");
      t.setAttribute("data-wm-rp-tuile", clef);
      t.append(el("b", "", chiffre), el("span", "", mot));
      return t;
    };
    jeu.append(
      tuile(String(j.clotures), j.clotures > 1 ? "RP clôturés" : "RP clôturé", "clotures"),
    );
    jeu.append(tuile(String(j.enCours), "RP en cours", "en-cours"));
    jeu.append(
      tuile(
        String(j.partenaires),
        j.partenaires > 1 ? "partenaires différents" : "partenaire",
        "partenaires",
      ),
    );
    //  « LE PLUS FRÉQUENT » A BESOIN DE DEUX RP : avec un seul chacun, il
    //  n'y a pas de plus fréquent, juste un premier dans l'alphabet.
    if (j.partenaireFrequent !== null && j.partenaireFrequent.rp > 1) {
      const t = el("div", "wm-rp__tuile wm-rp__tuile--perso");
      t.setAttribute("data-wm-rp-tuile", "partenaire");
      const mots = el("div", "");
      mots.append(
        el("b", "", j.partenaireFrequent.pseudo.split(/\s+/)[0]),
        el("span", "", `ton partenaire le plus fréquent · ${j.partenaireFrequent.rp} RP`),
      );
      t.append(visage(j.partenaireFrequent.pseudo, "wm-rp__visage--grand"), mots);
      jeu.append(t);
    }
    if (j.lieuFrequent !== null && j.lieuFrequent.rp > 1) {
      const t = photo(j.lieuFrequent.lieu, "wm-rp__tuile wm-rp__tuile--lieu", false);
      t.setAttribute("data-wm-rp-tuile", "lieu");
      t.append(
        el("b", "", j.lieuFrequent.lieu.nom),
        el("span", "", `ton lieu le plus joué · ${j.lieuFrequent.rp} RP`),
      );
      jeu.append(t);
    }
    if (j.lieuxEnTout > 0) {
      jeu.append(
        tuile(String(j.lieuxVisites), `lieux de Rhode visités, sur ${j.lieuxEnTout}`, "lieux"),
      );
    }
    if (j.plusLong !== null) {
      jeu.append(
        tuile(
          String(j.plusLong.reponses),
          `réponses dans ton plus long RP · « ${j.plusLong.titre} »`,
          "plus-long",
        ),
      );
    }
    jeu.append(tuile(String(j.reponses), "réponses au total dans tes RP", "reponses"));
  };

  const peindre = (): void => {
    if (tableLue) r.surLesLignes?.(lignes);
    tableau.hidden = vue !== "tableau";
    attente.hidden = vue !== "attente";
    const partage = sms === null
      ? { rp: lignes, sms: [] as readonly LigneDeRp[] }
      : partagerLesRp(lignes, forums);
    const trouves = partage.rp.filter((l) =>
      trouveDansLeRp(l, cherche, avecQui(l.sujetId), lieux)
    );
    const projetsTrouves = projets.filter((p) => trouveDansLeProjet(p, cherche, lieux));
    //  LA VUE CACHÉE SE VIDE : deux copies du même RP dans la page,
    //  dont une invisible, c'est deux boutons pour un geste.
    if (vue === "tableau") {
      attente.textContent = "";
      peindreLeTableau(trouves, projetsTrouves);
    } else {
      tableau.textContent = "";
      peindreLAttente(trouves, projetsTrouves);
    }
    peindreLesSms(partage.sms);
    peindreLeJeu(partage.rp);
    const aMoi = partage.rp.filter((l) => {
      const v = etatVu(l, r.pseudo);
      return v === "a-moi" || v === "neuf";
    }).length;
    compte.textContent = partage.rp.length === 0 && projets.length === 0
      ? "Rien pour l'instant. La relève remplit ce tableau une fois par heure."
      : cherche.trim() !== ""
      ? `${trouves.length + projetsTrouves.length} RP pour « ${cherche.trim()} ».`
      : `${partage.rp.length} RP, dont ${aMoi} où c'est à toi d'écrire.`;
  };

  /** Le choix des colonnes ne vit que dans le tableau. */
  const montrerLesColonnes = (): void => {
    const panneau = doc.querySelector<HTMLDetailsElement>("details.wm-rp__colonnes");
    if (panneau === null) return;
    panneau.hidden = vue !== "tableau";
    if (panneau.hidden) panneau.open = false;
  };

  for (const b of doc.querySelectorAll("[data-wm-rp-vue]")) {
    b.addEventListener("click", () => {
      vue = b.getAttribute("data-wm-rp-vue") ?? "attente";
      for (const autre of doc.querySelectorAll("[data-wm-rp-vue]")) {
        autre.setAttribute("aria-pressed", autre === b ? "true" : "false");
      }
      try {
        globalThis.localStorage?.setItem("wm.rp.vue", vue);
      } catch { /* une vue retenue est un confort */ }
      montrerLesColonnes();
      peindre();
    });
  }
  try {
    const retenue = globalThis.localStorage?.getItem("wm.rp.vue");
    if (retenue === "tableau" || retenue === "attente") {
      vue = retenue;
      for (const b of doc.querySelectorAll("[data-wm-rp-vue]")) {
        b.setAttribute(
          "aria-pressed",
          b.getAttribute("data-wm-rp-vue") === vue ? "true" : "false",
        );
      }
    }
  } catch { /* idem */ }
  montrerLesColonnes();

  const choixDuTri = doc.querySelector<HTMLSelectElement>("[data-wm-rp-tri]");
  try {
    const retenu = globalThis.localStorage?.getItem("wm.rp.tri");
    if (
      retenu !== null && retenu !== undefined && (TRIS as readonly string[]).includes(retenu)
    ) {
      tri = retenu as Tri;
    }
  } catch { /* un tri retenu est un confort */ }
  if (choixDuTri !== null) choixDuTri.value = tri;
  choixDuTri?.addEventListener("change", () => {
    const v = choixDuTri.value;
    tri = (TRIS as readonly string[]).includes(v) ? v as Tri : "defaut";
    try {
      globalThis.localStorage?.setItem("wm.rp.tri", tri);
    } catch { /* idem */ }
    peindre();
  });

  let attenteRecherche: ReturnType<typeof setTimeout> | undefined;
  doc.querySelector<HTMLInputElement>("[data-wm-rp-cherche]")?.addEventListener(
    "input",
    (e) => {
      const champ = e.target as HTMLInputElement;
      clearTimeout(attenteRecherche);
      attenteRecherche = setTimeout(() => {
        cherche = champ.value;
        peindre();
      }, 150);
    },
  );

  //  ── UN AJOUT À LA FOIS, ET IL LE DIT ──────────────────────────────
  //
  //  « Je peux plus ajouter de cartes. » — 23 novembre.
  //
  //  CE QUI S'EST PASSÉ : depuis que le titre se cherche tout seul, le
  //  clic attend une PAGE DE FORUMACTIF avant d'écrire quoi que ce soit
  //  — une à trois secondes. Et pendant ce temps, l'écran ne disait
  //  rien. On clique, rien ne bouge, on reclique : le second clic part
  //  avant que `lignes` ait appris la carte, la base refuse la clé en
  //  double, et le seul mot qu'on lit est « cette carte n'a pas pu être
  //  ajoutée ».
  //
  //  **UN BOUTON MUET PENDANT TROIS SECONDES EST UN BOUTON CASSÉ**, même
  //  quand le code derrière est juste. Deux choses, donc : il se grise
  //  le temps du vol, et il dit ce qu'il attend.
  // ════════════════════════════════════════════════════════════════
  //  0173 · AJOUTER UN RP
  //
  //  « + un RP » ouvre un tiroir : l'adresse du sujet s'il existe, ou
  //  un titre de travail ; avec qui ; où ; une note. Un RP avec adresse
  //  va dans `rp`, « prévu » ; un RP sans sujet va dans `rp_projet`.
  // ════════════════════════════════════════════════════════════════
  const tiroir = doc.querySelector<HTMLElement>("[data-wm-rp-ajout]");
  const ouvrirAjout = doc.querySelector<HTMLButtonElement>("[data-wm-rp-ajout-ouvrir]");
  const q = <T extends Element>(cle: string): T | null =>
    doc.querySelector<T>(`[data-wm-rp-${cle}]`);
  const champAdresse = q<HTMLInputElement>("neuf-adresse");
  const champTitre = q<HTMLInputElement>("neuf-titre");
  const champAvec = q<HTMLInputElement>("neuf-avec");
  const champNote = q<HTMLTextAreaElement>("neuf-note");
  const champLieu = q<HTMLInputElement>("neuf-lieu-cherche");
  const trouve = q<HTMLElement>("neuf-trouve");
  const puces = q<HTMLElement>("neuf-puces");
  const trouves = q<HTMLElement>("neuf-trouves");
  const grilleLieux = q<HTMLElement>("neuf-lieux");
  let avecNeuf: string[] = [];
  let lieuNeuf: number | null = null;
  let sujetLu: { id: number; titre: string | null } | null = null;

  const montrerLeTiroir = (ouvert: boolean): void => {
    if (tiroir === null) return;
    tiroir.hidden = !ouvert;
    ouvrirAjout?.setAttribute("aria-expanded", ouvert ? "true" : "false");
    if (ouvert) {
      peindreLesLieux();
      champAdresse?.focus();
    }
  };
  ouvrirAjout?.addEventListener(
    "click",
    () => montrerLeTiroir(tiroir === null || tiroir.hidden !== false),
  );
  q("ajout-fermer")?.addEventListener("click", () => montrerLeTiroir(false));
  q("ajout-annuler")?.addEventListener("click", () => {
    viderLeTiroir();
    montrerLeTiroir(false);
  });

  const peindreLesPuces = (): void => {
    if (puces === null) return;
    puces.textContent = "";
    for (const p of avecNeuf) {
      const b = el("button", "wm-rp__puce");
      b.type = "button";
      b.setAttribute("data-wm-rp-neuf-puce", p);
      b.append(visage(p), doc.createTextNode(`${p} ×`));
      b.setAttribute("aria-label", `Retirer ${p}`);
      b.addEventListener("click", () => {
        avecNeuf = avecNeuf.filter((x) => x !== p);
        peindreLesPuces();
      });
      puces.append(b);
    }
  };
  const ajouterQuelquun = (pseudo: string): void => {
    const p = pseudo.trim().slice(0, 40);
    if (p === "" || avecNeuf.length >= 8) return;
    if (!avecNeuf.some((x) => x.toLowerCase() === p.toLowerCase())) avecNeuf = [...avecNeuf, p];
    if (champAvec !== null) champAvec.value = "";
    if (trouves !== null) trouves.textContent = "";
    peindreLesPuces();
  };

  /** Combien de RP on a déjà faits avec quelqu'un. */
  const rpAvec = (pseudo: string): number =>
    lignes.filter((l) =>
      avecQui(l.sujetId).some((x) => x.toLowerCase() === pseudo.toLowerCase())
    )
      .length;

  let attenteMembres: ReturnType<typeof setTimeout> | undefined;
  champAvec?.addEventListener("input", () => {
    clearTimeout(attenteMembres);
    const texte = champAvec.value.trim();
    if (trouves === null) return;
    if (texte.length < 2) {
      trouves.textContent = "";
      return;
    }
    attenteMembres = setTimeout(() => {
      void (async () => {
        const reponse = await fetch(`${r.acces.url}/rest/v1/rpc/membres_a_lier`, {
          method: "POST",
          credentials: "omit",
          headers: {
            apikey: r.acces.clePubliable,
            Authorization: `Bearer ${r.jeton}`,
            ...enTeteDuMembre(),
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ p: { texte } }),
        }).catch(() => null);
        const lus = reponse !== null && reponse.ok ? await reponse.json().catch(() => []) : [];
        trouves.textContent = "";
        for (const m of Array.isArray(lus) ? lus : []) {
          const pseudo = String((m as { pseudo?: unknown }).pseudo ?? "");
          if (pseudo === "" || pseudo.trim() === r.pseudo.trim()) continue;
          const avatar = String((m as { avatar?: unknown }).avatar ?? "");
          if (avatar !== "") avatars.set(pseudo.toLowerCase(), avatar);
          const b = el("button", "wm-rp__trouve");
          b.type = "button";
          b.setAttribute("data-wm-rp-neuf-membre", pseudo);
          const n = rpAvec(pseudo);
          b.append(
            visage(pseudo),
            el("span", "", pseudo),
            el("small", "", n === 0 ? "pas encore de RP" : `${n} RP ensemble`),
          );
          b.addEventListener("click", () => ajouterQuelquun(pseudo));
          trouves.append(b);
        }
      })();
    }, 250);
  });
  //  ENTRÉE GARDE CE QUI EST TAPÉ : quelqu'un qu'on attend n'a pas
  //  forcément de carnet, et la recherche ne le trouverait pas.
  champAvec?.addEventListener("keydown", (e) => {
    if ((e as KeyboardEvent).key !== "Enter") return;
    e.preventDefault();
    ajouterQuelquun(champAvec.value);
  });

  const peindreLesLieux = (): void => {
    if (grilleLieux === null) return;
    grilleLieux.textContent = "";
    const texte = plie((champLieu?.value ?? "").trim());
    for (const lieu of lieux.values()) {
      if (texte !== "" && !plie(lieu.nom).includes(texte)) continue;
      const b = el("button", "wm-rp__lieu");
      b.type = "button";
      b.setAttribute("role", "radio");
      b.setAttribute("aria-checked", lieu.forumId === lieuNeuf ? "true" : "false");
      b.setAttribute("data-wm-rp-neuf-lieu", String(lieu.forumId));
      if (lieu.image !== "") {
        b.style.backgroundImage = `url("${lieu.image.replace(/"/g, "%22")}")`;
      }
      b.append(el("span", "", lieu.nom));
      b.addEventListener("click", () => {
        lieuNeuf = lieuNeuf === lieu.forumId ? null : lieu.forumId;
        peindreLesLieux();
      });
      grilleLieux.append(b);
    }
  };
  champLieu?.addEventListener("input", peindreLesLieux);

  /** Le titre et le lieu d'un sujet, lus sur sa page. Un confort : tout
   *  refus rend `null`, et la relève écrira le vrai titre plus tard. */
  async function lireLeSujet(
    sujetId: number,
  ): Promise<{ titre: string | null; lieu: number | null }> {
    try {
      const reponse = await fetch(`/t${sujetId}-`, { credentials: "same-origin" });
      if (!reponse.ok) return { titre: null, lieu: null };
      const page = new DOMParser().parseFromString(await reponse.text(), "text/html");
      const brut = page.querySelector("title")?.textContent ?? "";
      const titre = brut.split(/\s[—|·]\s/)[0].trim().slice(0, 160);
      let lieu: number | null = null;
      for (const a of page.querySelectorAll('a[href*="/f"]')) {
        const m = /\/f(\d+)-/.exec(a.getAttribute("href") ?? "");
        if (m !== null && lieux.has(Number(m[1]))) lieu = Number(m[1]);
      }
      return { titre: titre === "" ? null : titre, lieu };
    } catch {
      return { titre: null, lieu: null };
    }
  }

  let attenteSujet: ReturnType<typeof setTimeout> | undefined;
  champAdresse?.addEventListener("input", () => {
    clearTimeout(attenteSujet);
    sujetLu = null;
    if (trouve !== null) trouve.textContent = "";
    const sujetId = sujetDeLAdresse(champAdresse.value);
    if (sujetId === null) return;
    attenteSujet = setTimeout(() => {
      void (async () => {
        if (trouve !== null) trouve.textContent = "Je lis le sujet…";
        const lu = await lireLeSujet(sujetId);
        if (sujetDeLAdresse(champAdresse.value) !== sujetId) return;
        sujetLu = { id: sujetId, titre: lu.titre };
        if (lu.lieu !== null && lieuNeuf === null) {
          lieuNeuf = lu.lieu;
          peindreLesLieux();
        }
        if (trouve !== null) {
          const ou = lu.lieu === null ? "" : ` · ${lieux.get(lu.lieu)?.nom ?? ""}`;
          trouve.textContent = lu.titre === null
            ? "Je n'ai pas pu lire ce sujet ; il s'ajoutera quand même."
            : `✓ Trouvé : « ${lu.titre} »${ou}.`;
        }
      })();
    }, 400);
  });

  const viderLeTiroir = (): void => {
    for (const c of [champAdresse, champTitre, champAvec, champNote, champLieu]) {
      if (c !== null) c.value = "";
    }
    avecNeuf = [];
    lieuNeuf = null;
    sujetLu = null;
    if (trouve !== null) trouve.textContent = "";
    if (trouves !== null) trouves.textContent = "";
    peindreLesPuces();
    peindreLesLieux();
  };

  /** Les gens qu'on attend, écrits pour un sujet. */
  const inviterPour = async (sujetId: number, qui: readonly string[]): Promise<void> => {
    if (qui.length === 0) return;
    const fait = await rest(r, "rp_invite", {
      method: "POST",
      headers: { Prefer: "return=minimal,resolution=ignore-duplicates" },
      body: JSON.stringify(
        qui.map((pseudo) => ({ joueur_id: r.joueurId, sujet_id: sujetId, pseudo })),
      ),
    });
    if (fait.ok) invites.set(sujetId, [...new Set([...(invites.get(sujetId) ?? []), ...qui])]);
  };

  /** Une carte prévue pour un sujet qui existe. */
  const ajouterUnSujet = async (
    sujetId: number,
    titre: string,
    note: string,
    lieu: number | null,
    qui: readonly string[],
  ): Promise<boolean> => {
    const fait = await rest(r, "rp", {
      method: "POST",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({
        joueur_id: r.joueurId,
        sujet_id: sujetId,
        titre,
        etat: "prevu",
        description: note,
        ...(lieu === null ? {} : { lieu_choisi: lieu }),
      }),
    });
    if (!fait.ok) return false;
    lignes = [...lignes, {
      sujetId,
      titre,
      forumId: 0,
      forumNom: "",
      reponses: 0,
      dernierLe: null,
      dernierAuteur: "",
      dernierMessage: null,
      extrait: "",
      etat: "prevu",
      ordre: 0,
      description: note,
      lieuChoisi: lieu,
    }];
    await inviterPour(sujetId, qui);
    return true;
  };

  let enVol = false;
  q("ajouter")?.addEventListener("click", () => {
    if (enVol) return;
    const adresse = champAdresse?.value.trim() ?? "";
    const tape = champTitre?.value.trim().slice(0, 160) ?? "";
    const note = champNote?.value.slice(0, 600) ?? "";
    const sujetId = adresse === "" ? null : sujetDeLAdresse(adresse);
    if (adresse !== "" && sujetId === null) {
      dit.textContent =
        "Il me faut l'adresse du sujet — celle qui contient un « t » suivi d'un numéro.";
      return;
    }
    if (sujetId === null && tape === "") {
      dit.textContent = "Il me faut l'adresse du sujet, ou un titre de travail.";
      return;
    }
    if (sujetId !== null && lignes.some((l) => l.sujetId === sujetId)) {
      dit.textContent = "Ce RP est déjà dans ton tableau.";
      return;
    }
    const bouton = q<HTMLButtonElement>("ajouter");
    enVol = true;
    if (bouton !== null) bouton.disabled = true;
    void (async () => {
      let ok: boolean;
      let titre = tape;
      if (sujetId !== null) {
        if (titre === "" && sujetLu?.id !== sujetId) {
          dit.textContent = "Je cherche le titre du sujet…";
        }
        if (titre === "") {
          titre = sujetLu?.id === sujetId && sujetLu.titre !== null
            ? sujetLu.titre
            : (await lireLeSujet(sujetId)).titre ?? "";
        }
        ok = await ajouterUnSujet(sujetId, titre, note, lieuNeuf, avecNeuf);
      } else {
        const fait = await rest(r, "rp_projet", {
          method: "POST",
          headers: { Prefer: "return=representation" },
          body: JSON.stringify({
            joueur_id: r.joueurId,
            titre,
            lieu: lieuNeuf,
            note,
            avec: avecNeuf,
          }),
        });
        ok = fait.ok;
        const neuf = Array.isArray(fait.corps) ? projetDepuis(fait.corps[0]) : null;
        if (neuf !== null) projets = [...projets, neuf];
      }
      enVol = false;
      if (bouton !== null) bouton.disabled = false;
      if (!ok) {
        dit.textContent = "Ce RP n'a pas pu être ajouté.";
        return;
      }
      dit.textContent = titre === ""
        ? "Ajouté. Dès que tu y écriras, la relève le remplira."
        : `Ajouté : « ${titre} ».`;
      ouvertes.add("prevu");
      viderLeTiroir();
      peindre();
    })();
  });

  /** Relier un RP sans sujet au sujet qui vient d'ouvrir. */
  const rattacherLeProjet = async (pr: Projet, adresse: string): Promise<void> => {
    const sujetId = sujetDeLAdresse(adresse);
    if (sujetId === null) {
      dit.textContent = "Il me faut l'adresse du sujet.";
      return;
    }
    if (!lignes.some((l) => l.sujetId === sujetId)) {
      const ok = await ajouterUnSujet(sujetId, pr.titre, pr.note, pr.lieu, pr.avec);
      if (!ok) {
        dit.textContent = "Ce RP n'a pas pu être relié.";
        return;
      }
    }
    await retirerLeProjet(pr);
    dit.textContent = `« ${pr.titre} » est relié à son sujet.`;
  };

  const retirerLeProjet = async (pr: Projet): Promise<void> => {
    const fait = await rest(r, `rp_projet?id=eq.${encodeURIComponent(pr.id)}`, {
      method: "DELETE",
      headers: { Prefer: "return=minimal" },
    });
    if (!fait.ok) {
      dit.textContent = "Ce RP n'a pas pu être retiré.";
      return;
    }
    projets = projets.filter((x) => x.id !== pr.id);
    peindre();
  };

  const panneau = doc.querySelector<HTMLElement>("[data-wm-rp-colonnes]");
  const peindreLesColonnes = (): void => {
    if (panneau === null) return;
    panneau.textContent = "";
    for (const colonne of ETATS) {
      const ligne = doc.createElement("label");
      ligne.className = "wm-rp__colonnes-choix";
      const case_ = doc.createElement("input");
      case_.type = "checkbox";
      case_.checked = !cachees.has(colonne.clef);
      case_.setAttribute("data-wm-rp-colonne-montree", colonne.clef);
      const mot = doc.createElement("span");
      //  LE NOM QU'ELLE PORTE, pas le mot du code : si le joueur a
      //  renommé « prévu » en « mes envies », c'est « mes envies »
      //  qu'il cherche dans cette liste.
      mot.textContent = noms.get(colonne.clef) ?? colonne.mot;
      ligne.append(case_, mot);
      case_.addEventListener("change", () => {
        const montree = case_.checked;
        if (montree) cachees.delete(colonne.clef);
        else cachees.add(colonne.clef);
        //  ON REPEINT TOUT DE SUITE, ET ON ENREGISTRE DERRIÈRE : la
        //  colonne doit disparaître au clic, pas après un
        //  aller-retour. Si l'écriture échoue, le mot le dit et le
        //  choix ne survivra pas au rechargement — ce qui est plus
        //  honnête que de refuser le clic.
        peindre();
        void (async () => {
          const fait = await rest(r, "rp_colonne", {
            method: "POST",
            headers: {
              //  `merge-duplicates` : la ligne existe peut-être déjà
              //  parce que le joueur a renommé la colonne. Un POST sec
              //  se ferait refuser par la clé primaire.
              Prefer: "return=minimal,resolution=merge-duplicates",
            },
            body: JSON.stringify({
              joueur_id: r.joueurId,
              etat: colonne.clef,
              //  LE NOM EST OBLIGATOIRE EN BASE (entre 1 et 24
              //  signes) : on repose celui qui est en place, ou le mot
              //  par défaut. Sans ça, cacher une colonne jamais
              //  renommée se ferait refuser par la contrainte.
              nom: noms.get(colonne.clef) ?? colonne.mot,
              montree,
            }),
          });
          if (!fait.ok) {
            dit.textContent = "Ce choix de colonnes n'a pas pu être enregistré.";
          }
        })();
      });
      panneau.append(ligne);
    }
  };
  peindreLesColonnes();

  //  ── L'INTERRUPTEUR DES CLÔTURÉS S'EN EST ALLÉ ───────────────────
  //
  //  « Dans ce cas, si on peut choisir quelles colonnes afficher, tu
  //  n'es plus obligé de mettre celui qui est tout à droite. » —
  //  23 novembre, après le panneau des colonnes.
  //
  //  ELLE A RAISON, ET C'EST MOI QUI AVAIS DÉFENDU LE CONTRAIRE une
  //  heure plus tôt : « deux gestes pour deux besoins », disais-je, l'un
  //  à portée parce qu'on le bascule souvent, l'autre rangé parce qu'on
  //  le règle une fois. L'argument tenait tant que le panneau n'existait
  //  pas. Dès qu'il existe, c'est DEUX CONTRÔLES POUR UNE SEULE CHOSE —
  //  et deux chemins vers le même état finissent toujours par se
  //  contredire : l'interrupteur gardait son choix dans `localStorage`,
  //  le panneau l'écrit en base. Un joueur qui cachait les clôturés d'un
  //  côté et les montrait de l'autre aurait eu raison de ne plus savoir
  //  lequel croire.
  //
  //  LES CLÔTURÉS N'ONT DONC PLUS RIEN DE PARTICULIER : ils sont la
  //  sixième ligne du panneau, comme les cinq autres. Le choix suit le
  //  joueur d'un appareil à l'autre, ce que `localStorage` ne faisait
  //  pas, et la page a un contrôle de moins.

  let charge = false;
  const charger = (): void => {
    if (charge) return;
    charge = true;
    void (async () => {
      //  LES CINQ LECTURES PARTENT ENSEMBLE. Les compagnons, les
      //  invités, les forums et les noms de colonnes ne dépendent pas
      //  des RP : les enchaîner ajouterait quatre allers-retours au
      //  premier affichage pour rien.
      const [lus, avec, titres, pris, lesProjets, lesBrouillons] = await Promise.all([
        rest(r, "rp?select=*&order=ordre,dernier_le.desc"),
        rest(r, "rp_participant?select=sujet_id,pseudo"),
        //  `montree` EN MÊME TEMPS QUE `nom` : c'est la même ligne, et
        //  une seconde requête pour une colonne de la même table serait
        //  un aller-retour offert.
        rest(r, "rp_colonne?select=etat,nom,montree"),
        rest(r, "rp_invite?select=sujet_id,pseudo"),
        rest(r, "rp_projet?select=*&order=cree_le"),
        rest(r, "brouillon?select=sujet_id,mots&sujet_id=not.is.null"),
        lireLesForums(r.racine, lieux).then((t) => {
          forums = t;
        }),
      ]);
      if (Array.isArray(lesProjets.corps)) {
        projets = (lesProjets.corps as unknown[]).map(projetDepuis)
          .filter((x): x is Projet => x !== null);
      }
      if (Array.isArray(lesBrouillons.corps)) {
        for (const b of lesBrouillons.corps as Record<string, unknown>[]) {
          const sujetId = Number(b.sujet_id);
          if (Number.isInteger(sujetId) && sujetId > 0) {
            brouillons.set(sujetId, Number(b.mots ?? 0));
          }
        }
      }
      if (Array.isArray(titres.corps)) {
        for (const c of titres.corps as Record<string, unknown>[]) {
          const clef = String(c.etat ?? "");
          const nom = String(c.nom ?? "").trim();
          if (clef !== "" && nom !== "") noms.set(clef, nom);
          //  ── MONTRÉE SAUF SI LA LIGNE DIT NON ───────────────────────
          //
          //  Une ligne de `rp_colonne` n'existe que si le joueur a
          //  touché à la colonne. Lire l'absence comme « cachée »
          //  viderait un carnet neuf de toutes ses colonnes — c'est la
          //  raison du `default true` en base, et elle vaut ici aussi.
          if (clef !== "" && c.montree === false) cachees.add(clef);
        }
      }
      if (Array.isArray(pris.corps)) {
        for (const p of pris.corps as Record<string, unknown>[]) {
          const sujetId = Number(p.sujet_id);
          const pseudo = String(p.pseudo ?? "").trim();
          if (!Number.isInteger(sujetId) || pseudo === "") continue;
          const deja = invites.get(sujetId) ?? [];
          if (!deja.includes(pseudo)) invites.set(sujetId, [...deja, pseudo]);
        }
      }
      if (Array.isArray(avec.corps)) {
        for (const p of avec.corps as Record<string, unknown>[]) {
          const sujetId = Number(p.sujet_id);
          const pseudo = String(p.pseudo ?? "").trim();
          if (!Number.isInteger(sujetId) || pseudo === "") continue;
          const deja = compagnons.get(sujetId) ?? [];
          if (!deja.includes(pseudo)) compagnons.set(sujetId, [...deja, pseudo]);
        }
      }
      if (Array.isArray(lus.corps)) {
        lignes = (lus.corps as Record<string, unknown>[]).map((c) => ({
          sujetId: Number(c.sujet_id),
          titre: String(c.titre ?? ""),
          forumId: Number(c.forum_id ?? 0),
          forumNom: String(c.forum_nom ?? ""),
          reponses: Number(c.reponses ?? 0),
          dernierLe: typeof c.dernier_le === "string" ? c.dernier_le : null,
          dernierAuteur: String(c.dernier_auteur ?? ""),
          dernierMessage: typeof c.dernier_message === "number" ? c.dernier_message : null,
          extrait: String(c.extrait ?? ""),
          etat: String(c.etat ?? "en-cours"),
          ordre: Number(c.ordre ?? 0),
          description: String(c.description ?? ""),
          lieuChoisi: typeof c.lieu_choisi === "number" ? c.lieu_choisi : null,
        }));
      }
      //  LE PANNEAU SE REPEINT APRÈS LA LECTURE, et il le faut : il est
      //  posé avant, donc avec les mots du code et toutes les cases
      //  cochées. Sans ce second passage, un joueur qui avait caché
      //  trois colonnes les verrait cochées dans le panneau et absentes
      //  du tableau.
      tableLue = true;
      peindreLesColonnes();
      peindre();
      //  ── LES VISAGES, EN UNE REQUÊTE ───────────────────────────────
      //  Après la première peinture : des initiales d'abord, les
      //  avatars quand ils arrivent.
      const pseudos = new Set<string>();
      for (const l of lignes) {
        if (l.dernierAuteur !== "") pseudos.add(l.dernierAuteur.trim());
        for (const p of avecQui(l.sujetId)) pseudos.add(p);
      }
      for (const pr of projets) for (const p of pr.avec) pseudos.add(p);
      if (pseudos.size > 0) {
        const reponse = await fetch(`${r.acces.url}/rest/v1/rpc/visages`, {
          method: "POST",
          credentials: "omit",
          headers: {
            apikey: r.acces.clePubliable,
            Authorization: `Bearer ${r.jeton}`,
            ...enTeteDuMembre(),
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ p: { pseudos: [...pseudos].slice(0, 60) } }),
        }).catch(() => null);
        const vus = reponse !== null && reponse.ok ? await reponse.json().catch(() => []) : [];
        for (const v of Array.isArray(vus) ? vus : []) {
          const o = v as { pseudo?: unknown; avatar?: unknown };
          if (typeof o.pseudo === "string" && typeof o.avatar === "string" && o.avatar !== "") {
            avatars.set(o.pseudo.trim().toLowerCase(), o.avatar);
          }
        }
        if (avatars.size > 0) peindre();
      }
    })();
  };

  peindre();
  for (const l of doc.querySelectorAll('[data-wm-carnet-onglet="mes-rp"]')) {
    l.addEventListener("click", charger);
  }
  //  ── ON NE CHARGE TOUJOURS PAS AU DÉMARRAGE ────────────────────────
  //
  //  Le Dashboard annonce les réponses reçues depuis le 3 décembre, et
  //  il a fallu une seconde pour ne PAS les chercher ici : ces cinq
  //  lectures au chargement auraient payé la page d'arrivée de tout le
  //  monde pour un encadré que la plupart verront vide. Elles sont
  //  dans `carnet()` (migration 0109), qui est déjà un appel.
  //
  //  `surLesLignes` reste utile : quand l'onglet s'ouvre enfin, le
  //  bloc et le compteur se remettent d'accord avec la table — un RP
  //  clôturé à l'instant disparaît des annonces sans recharger.
  if (globalThis.location?.hash === "#mes-rp") charger();

  return true;
}
