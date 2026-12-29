// ════════════════════════════════════════════════════════════════════
//  src/navigateur/panneau-staff.ts
//  Ce que le panneau du staff affiche, sans toucher au DOM.
//
//  « Le panneau, faut le mettre dans la zone staff. » — 28 novembre.
//  Il vit donc dans un sujet de `/f106-gestion`, que les invités ne
//  voient pas. CE N'EST PAS LA SÉCURITÉ : la section cachée évite de
//  montrer le panneau à tout le monde, et c'est tout. Ce qui protège
//  vraiment est `est_staff()` côté base, qui refuse l'appel quelle que
//  soit la page d'où il part.
//
//  ── POURQUOI UN MODULE SANS DOM ─────────────────────────────────────
//
//  Trois choses se décident ici et n'ont rien à voir avec l'affichage :
//  ce que l'écran doit montrer selon l'état de la session, comment on
//  lit un numéro de membre tapé à la main, et ce qu'un refus de la base
//  veut dire pour la personne. Les trois se testent sans navigateur ;
//  le reste est du balisage.
// ════════════════════════════════════════════════════════════════════

import type { PassageDeTache } from "../domaine/etat-de-la-releve.ts";

/** Dans quel état le panneau se trouve. */
export type Etat =
  /** Pas de laissez-passer : le carnet n'est pas ouvert. */
  | { readonly quoi: "deconnecte" }
  /** Connectée, mais pas dans le groupe Administrateurs. */
  | { readonly quoi: "pas-staff" }
  /** Prêt, personne n'est encore cherchée. */
  | { readonly quoi: "vide" }
  /** Une recherche est en cours. */
  | { readonly quoi: "cherche" }
  | { readonly quoi: "joueur"; readonly vu: JoueurVu }
  | { readonly quoi: "refus"; readonly dit: string };

export type MedailleACocher = {
  readonly slug: string;
  readonly nom: string;
  readonly categorie: string;
  readonly exigence: string;
  readonly recompense: string;
};

export type MedailleObtenue = {
  readonly slug: string;
  readonly nom: string;
  readonly obtenueLe: string;
  readonly par: string;
};

export type JoueurVu = {
  readonly forumUserId: number;
  readonly pseudo: string;
  readonly obtenues: number;
  readonly total: number;
  readonly aDecerner: readonly MedailleACocher[];
  /** Celles que la relève compte et qu'il n'a pas encore (0188), pour
   *  le cas où elle en aurait raté une. */
  readonly automatiques?: readonly MedailleACocher[];
  readonly obtenuesListe: readonly MedailleObtenue[];
};

/** Un numéro de membre, lu de ce que le staff a tapé.
 *
 *  ON ACCEPTE CE QU'ON COPIE VRAIMENT : un numéro, `/u4`, `u4`, une
 *  adresse entière de profil. Le staff a le profil sous les yeux, et
 *  lui demander d'extraire le nombre à la main est une occasion de se
 *  tromper d'un chiffre — sur une page qui décerne. */
export function numeroDeMembre(saisi: string): number | null {
  const trouve = saisi.trim().match(/(?:^|\/)u(\d+)|^(\d+)$/i);
  if (trouve === null) return null;
  const n = Number(trouve[1] ?? trouve[2]);
  return Number.isInteger(n) && n > 0 ? n : null;
}

/** Ce qu'on dit à la personne quand la base refuse.
 *
 *  LES CODES DE LA BASE NE SONT PAS DES PHRASES. `PAS_STAFF` affiché
 *  tel quel laisse croire à une panne ; et un refus qu'on ne comprend
 *  pas se retente, ce qui est exactement ce qu'il ne faut pas faire
 *  avec un bouton qui verse de l'argent. */
export function enClair(code: string): string {
  switch (code) {
    case "PAS_STAFF":
      //  DEUX CAUSES, ET LA SECONDE EST LA PLUS FRÉQUENTE AU DÉBUT.
      //  Vu le 30 novembre : le panneau refusait un compte qui EST
      //  dans le groupe Administrateurs, parce que la relève n'avait
      //  pas encore recopié le groupe dans la base. La phrase
      //  n'accusait que la première cause, et envoyait chercher la
      //  panne du mauvais côté.
      return "Ce compte n'est pas reconnu comme staff. Soit il n'est pas " +
        "dans le groupe Administrateurs du forum, soit la relève n'a pas " +
        "encore recopié le groupe — elle le fait chaque nuit.";
    case "JOUEUR_INCONNU":
      return "Aucun personnage validé ne porte ce numéro de membre.";
    case "FORUM_USER_ID_MANQUANT":
      return "Il faut un numéro de membre.";
    case "MEDAILLE_INCONNUE":
      return "Cette médaille n'existe pas au catalogue.";
    case "MEDAILLE_AUTOMATIQUE":
      return "La relève décerne celle-là toute seule : elle tombera à la " +
        "date où la condition a été remplie, pas à celle du clic.";
    case "OBJET_INCONNU":
      return "Cet objet n'est pas au catalogue. Rien n'a été versé.";
    case "MOTIF_MANQUANT":
      return "Écris pourquoi : le motif est obligatoire. Rien n'a été versé.";
    case "MOTIF_TROP_LONG":
      return "Le motif dépasse 300 caractères. Rien n'a été versé.";
    case "UNE_CHOSE_A_LA_FOIS":
      return "Offre soit des Pokédollars, soit un objet. Rien n'a été versé.";
    case "MONTANT_HORS_BORNES":
      return "Le montant doit aller de 1 à 1 000 000. Rien n'a été versé.";
    case "QUANTITE_HORS_BORNES":
      return "La quantité doit aller de 1 à 999. Rien n'a été versé.";
    case "SOLDE_INSUFFISANT":
      return "Son solde est plus bas que ce montant : on ne descend pas sous zéro. " +
        "Rien n'a été retiré.";
    case "MEDAILLE_DE_LA_RELEVE":
      return "Celle-là vient de la relève : elle reviendrait au passage suivant. " +
        "Rien n'a été retiré.";
    case "MEDAILLE_PAS_OBTENUE":
      return "Cette médaille n'est déjà plus à ce membre. Rien n'a été retiré.";
    case "BRECHE_DEJA_OUVERTE":
      return "Une brèche est déjà ouverte. Ferme-la d'abord.";
    case "DUREE_INVALIDE":
      return "La durée doit aller de 1 à 30 jours.";
    case "NOM_MANQUANT":
      return "Écris le nom de l'événement (120 caractères au plus). Rien n'a été noté.";
    case "JOUR_ILLISIBLE":
      return "Il faut le jour de l'événement. Rien n'a été noté.";
    case "GROUPE_INCONNU":
      return "Ce groupe n'existe pas. Rien n'a changé.";
    case "PAS_VALIDE":
      return "Ce membre n'est pas encore validé : c'est la validation qui donne son groupe. " +
        "Rien n'a changé.";
    case "CADEAU_ILLISIBLE":
      return "La base n'a pas pu lire ce cadeau. Rien n'a été versé.";
    default:
      return `La base a refusé (${code}).`;
  }
}

/** Les médailles à cocher, rangées par catégorie et dans l'ordre reçu.
 *
 *  L'ordre vient de `rang`, celui du sujet t1012 : un panneau qui les
 *  listerait autrement que l'annexe obligerait à chercher deux fois. */
export function parCategorie(
  liste: readonly MedailleACocher[],
): { categorie: string; medailles: MedailleACocher[] }[] {
  const rangs: { categorie: string; medailles: MedailleACocher[] }[] = [];
  for (const m of liste) {
    const vu = rangs.find((r) => r.categorie === m.categorie);
    if (vu === undefined) rangs.push({ categorie: m.categorie, medailles: [m] });
    else vu.medailles.push(m);
  }
  return rangs;
}

/** La date du jour, au format que la base attend.
 *
 *  `YYYY-MM-DD` et pas un horodatage : le staff coche « c'était le
 *  24 », pas « c'était le 24 à 18 h 03 ». La base complète à minuit. */
export function dateDuJour(maintenant: Date): string {
  const d = (n: number) => String(n).padStart(2, "0");
  return `${maintenant.getFullYear()}-${d(maintenant.getMonth() + 1)}-${
    d(maintenant.getDate())
  }`;
}

/** Une date tapée par le staff est-elle acceptable ?
 *
 *  PAS DE DATE DANS L'AVENIR. Une médaille décernée demain ne se verra
 *  pas dans le relevé d'aujourd'hui, et personne ne comprendra pourquoi
 *  elle manque. Un champ `type="date"` ne l'empêche pas tout seul. */
export function dateAcceptable(saisie: string, maintenant: Date): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(saisie)) return false;
  return saisie <= dateDuJour(maintenant);
}

// ════════════════════════════════════════════════════════════════════
//  CE QU'UNE PERSONNE A DÉJÀ FAIT SUR LE FORUM
//
//  « Dans le panneau staff, tu dois aussi afficher si une personne a
//  écrit dans les demandes ou dans la FAQ / suggestions, et si elle a
//  signalé sa présentation. » — 30 novembre.
//
//  ── POURQUOI ÇA NE PASSE PAS PAR LA BASE ───────────────────────────
//
//  La réponse est sur le forum, pas dans Supabase, et elle change à
//  chaque message. La faire passer par la relève voudrait dire trois
//  tables, une tâche de plus, et une réponse vieille d'une nuit — le
//  jour où quelqu'un signale sa présentation à 9 h, le panneau dirait
//  non jusqu'au lendemain, c'est-à-dire exactement quand on le
//  regarde. Le panneau lit donc les trois sujets lui-même, à la
//  demande.
//
//  Les trois sont courts (neuf, deux et un messages au 30 novembre),
//  et la lecture n'a lieu qu'au moment où le staff cherche quelqu'un.
// ════════════════════════════════════════════════════════════════════

export type SujetSuivi = {
  readonly clef: string;
  readonly nom: string;
  readonly chemin: string;
};

export const SUJETS_SUIVIS: readonly SujetSuivi[] = [
  { clef: "demandes", nom: "Demandes", chemin: "/t995-demandes" },
  { clef: "faq", nom: "FAQ & suggestions", chemin: "/t997-faq-suggestions" },
  {
    clef: "presentation",
    nom: "Présentation signalée",
    chemin: "/t50-informations-sur-les-presentations",
  },
];

/** Le numéro de membre derrière un lien de profil.
 *
 *  STRICT, PARCE QUE LE DOM NE L'EST PAS. Un bloc de profil contient
 *  aussi `/u1rpgsheet`, la fiche RPG : un `^/u(\d+)` naïf y lit « 1 »
 *  et attribue le message au mauvais compte. Il faut donc qu'un tiret
 *  ou la fin de la chaîne suive le nombre. */
export function numeroDeProfil(href: string): number | null {
  const t = href.trim().match(/\/u(\d+)(?:-|$)/);
  if (t === null) return null;
  const n = Number(t[1]);
  return Number.isInteger(n) && n > 0 ? n : null;
}

/** Le numéro d'ancre d'un message, depuis l'identifiant de son bloc.
 *
 *  Forumactif pose `id="p15569"` sur le bloc et répond à `#15569` :
 *  les deux ne s'écrivent pas pareil, et un lien vers `#p15569` tombe
 *  en haut du sujet sans rien dire. */
export function ancreDuMessage(id: string): string | null {
  const t = id.trim().match(/^p(\d+)$/);
  return t === null ? null : t[1];
}

/** Les autres pages d'un sujet, depuis les liens de sa pagination.
 *
 *  ON NE DEVINE PAS LE NOMBRE DE PAGES. Forumactif change de pas
 *  selon les réglages ; les liens, eux, sont justes. On les garde dans
 *  l'ordre vu, sans doublon, et on s'arrête à vingt — une boucle de
 *  lecture sur un sujet géant bloquerait le panneau sans rien dire.
 *
 *  ── CHAQUE LIEN EST RÉSOLU CONTRE LE SUJET ─────────────────────────
 *
 *  La pagination écrit `?start=15`, sans chemin. Relu tel quel depuis
 *  la page du panneau, qui vit dans `/f106-gestion`, ça demande la
 *  seconde page de la ZONE DE GESTION — qui répond 200, qui ne
 *  contient évidemment pas la personne cherchée, et le panneau dit
 *  « non » à quelqu'un qui a bien écrit. Pris dans le harnais le
 *  30 novembre, après avoir cherché dans la mauvaise direction. */
export function autresPages(
  hrefs: readonly string[],
  sujet: string,
): string[] {
  const socle = "https://wild-mystery.invalid";
  const base = new URL(sujet, socle);
  const vues = new Set([base.pathname + base.search]);
  const suite: string[] = [];
  for (const h of hrefs) {
    if (!h.includes("start=")) continue;
    let u: URL;
    try {
      u = new URL(h.split("#")[0], base);
    } catch {
      continue;
    }
    if (u.origin !== socle) continue;
    const propre = u.pathname + u.search;
    if (vues.has(propre)) continue;
    vues.add(propre);
    suite.push(propre);
    if (suite.length === 20) break;
  }
  return suite;
}

// ── les sujets clôturés à ranger (0143) ─────────────────────────────
//
//  « Ajouter un tag pour qu'on le déplace nous-mêmes, et afficher ça
//  dans le panneau staff » — 23 décembre. Le tag est « [Clôturé] »
//  devant le titre ; cette liste dit au staff ce qui attend d'être
//  déplacé, et si le verrou a tenu.

export type SujetARanger = {
  readonly sujetId: number;
  readonly titre: string | null;
  readonly closLe: string;
  readonly mentionne: string;
  readonly bilanPoste: boolean;
  readonly verrouilleLe: string | null;
  readonly erreur: string | null;
  readonly essais: number;
};

/** La réponse de `sujets_clos_a_ranger`, ou null si elle est illisible.
 *  Une ligne illisible est sautée, pas la liste entière. */
export function lireLesSujetsARanger(brut: unknown): SujetARanger[] | null {
  if (!Array.isArray(brut)) return null;
  const sortie: SujetARanger[] = [];
  for (const b of brut) {
    if (typeof b !== "object" || b === null) continue;
    const d = b as Record<string, unknown>;
    const id = Number(d.sujetId);
    if (!Number.isInteger(id) || id <= 0) continue;
    const texte = (v: unknown) => (typeof v === "string" && v !== "" ? v : null);
    sortie.push({
      sujetId: id,
      titre: texte(d.titre),
      closLe: typeof d.closLe === "string" ? d.closLe : "",
      mentionne: typeof d.mentionne === "string" ? d.mentionne : "",
      bilanPoste: d.bilanPoste === true,
      verrouilleLe: texte(d.verrouilleLe),
      erreur: texte(d.erreur),
      essais: Number.isFinite(Number(d.essais)) ? Number(d.essais) : 0,
    });
  }
  return sortie;
}

export type EtatDuSujetClos = {
  readonly cle: "attend-bilan" | "en-cours" | "verrouille" | "refuse" | "abandonne";
  readonly texte: string;
};

/** Le plafond d'essais de la relève — le même que dans la 0143. */
export const ESSAIS_DE_VERROU = 10;

/** Ce que le staff doit savoir du verrou, en une ligne.
 *
 *  UN REFUS DIT POURQUOI : « droit refusé » sans la raison envoie
 *  chercher partout. Et au dixième essai, la relève a lâché — c'est au
 *  staff de verrouiller à la main, et la ligne le dit. */
export function etatDuSujetClos(s: SujetARanger): EtatDuSujetClos {
  if (s.verrouilleLe !== null) return { cle: "verrouille", texte: "verrouillé" };
  if (!s.bilanPoste) return { cle: "attend-bilan", texte: "bilan pas encore posté" };
  if (s.erreur !== null && s.essais >= ESSAIS_DE_VERROU) {
    return {
      cle: "abandonne",
      texte: `à verrouiller à la main — ${s.erreur}`,
    };
  }
  if (s.erreur !== null) {
    return { cle: "refuse", texte: `verrou refusé (essai ${s.essais}) — ${s.erreur}` };
  }
  return { cle: "en-cours", texte: "verrou au prochain passage" };
}

/** `2026-12-23T10:05:00+00:00` → `23/12/2026`. */
export function dateCourte(iso: string): string {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m === null ? "" : `${m[3]}/${m[2]}/${m[1]}`;
}

/** Le nom à afficher : le titre du RP s'il est connu, sinon le numéro. */
export function nomDuSujetClos(s: SujetARanger): string {
  return s.titre ?? `Sujet ${s.sujetId}`;
}

// ════════════════════════════════════════════════════════════════════
//  L'ÉTAT DE LA RELÈVE — « si le MJ est bien passé », 24 décembre 2026
// ════════════════════════════════════════════════════════════════════

/** Les lignes de `releve_etat()`, telles qu'elles arrivent.
 *
 *  TOLÉRANTE COMME LES AUTRES LECTURES DE CE FICHIER : une ligne
 *  illisible est sautée, pas fatale. Le panneau doit afficher les
 *  vingt-deux tâches lisibles même si la vingt-troisième arrive de
 *  travers — c'est justement les jours de panne qu'on le consulte. */
export function lirEtatDeLaReleve(brut: unknown): PassageDeTache[] | null {
  if (typeof brut !== "object" || brut === null) return null;
  const liste = (brut as { taches?: unknown }).taches;
  if (!Array.isArray(liste)) return null;
  const sortie: PassageDeTache[] = [];
  for (const b of liste) {
    if (typeof b !== "object" || b === null) continue;
    const d = b as Record<string, unknown>;
    if (typeof d.tache !== "string" || d.tache === "") continue;
    if (typeof d.passeLe !== "string") continue;
    const quand = new Date(d.passeLe);
    if (Number.isNaN(quand.getTime())) continue;
    sortie.push({
      tache: d.tache,
      passeLe: quand,
      traites: Number.isFinite(Number(d.traites)) ? Number(d.traites) : 0,
      erreurs: Array.isArray(d.erreurs)
        ? d.erreurs.filter((e): e is string => typeof e === "string")
        : [],
    });
  }
  return sortie;
}

/** Un événement du forum, et si ce membre y était (0179). */
export type EvenementVu = {
  readonly nom: string;
  readonly jour: string;
  readonly present: boolean;
};

/** La réponse de `evenements_du_membre`, ou nul si elle est illisible. */
export function lireLesEvenements(brut: unknown): EvenementVu[] | null {
  if (!Array.isArray(brut)) return null;
  const lus: EvenementVu[] = [];
  for (const e of brut) {
    if (typeof e?.nom !== "string" || typeof e?.jour !== "string") return null;
    lus.push({ nom: e.nom, jour: e.jour, present: e.present === true });
  }
  return lus;
}
