// ════════════════════════════════════════════════════════════════════
//  src/navigateur/pension.ts
//
//  LE TABLEAU DES PENSIONNAIRES, ET CE QU'IL DIT DE CHACUN.
//
//  « ça actualise le sujet pour montrer tous les pokémons en pension,
//  depuis combien de temps, combien de niveaux gagnés. »
//  — 4 décembre 2026.
//
//  ── CE FICHIER NE CALCULE PAS LES NIVEAUX ───────────────────────────
//
//  Ils viennent de `pensionnaires_du_sujet` (0106), qui refait
//  l'arithmétique de `rendre_pension` à l'identique — et un essai de
//  contrat tient les deux côte à côte contre un vrai PostgreSQL. Les
//  recalculer ici ferait un TROISIÈME endroit où la même règle est
//  écrite, et le jour où le rythme change, deux sur trois seraient
//  faux.
//
//  Ce qu'il fait : mettre en phrase, et déduire ce qui ne demande
//  aucune règle — le niveau courant, et quand tombe le prochain.
//
//  ── LE SÉJOUR COMMENCE À LA PRISE, PAS AU DÉPÔT ─────────────────────
//
//  C'est la règle de la 0065, et elle surprend : un pokémon déposé il y
//  a trente jours chez un gérant qui ne l'a pas encore pris n'a RIEN
//  gagné, et `rendre_pension` refuse même de le rendre. Le tableau doit
//  donc distinguer « en pension depuis… » de « déposé, en attente ».
//  Confondre les deux, c'est promettre des niveaux qui n'existent pas.
// ════════════════════════════════════════════════════════════════════

/** Une ligne telle que `pensionnaires_du_sujet` (0106) la rend. */
export interface Pensionnaire {
  readonly pensionId: string;
  readonly pseudo: string;
  readonly especeId: number;
  readonly espece: string;
  /** Vide s'il n'en a pas : la base rend `''`, jamais `null`. */
  readonly surnom: string;
  readonly niveauAuDepot: number;
  readonly deposeLe: string;
  /** Nul tant que le gérant n'a pas pris. */
  readonly acceptePar: string | null;
  readonly jours: number;
  readonly niveauxGagnes: number;
  readonly tarif: number;
}

/** Le rythme de la pension, lu par `pension_du_sujet` (0065). */
export interface RythmeDePension {
  readonly joursParNiveau: number;
  readonly plafond: number;
}

export interface LignePensionnaire {
  readonly pensionId: string;
  readonly pseudo: string;
  readonly especeId: number;
  /** Le surnom s'il y en a un, l'espèce sinon. Jamais vide. */
  readonly nom: string;
  /** L'espèce, toujours — même quand elle sert déjà de nom. Le tableau
   *  l'écrit en second, en plus discret, et ne la répète pas quand les
   *  deux sont le même mot. */
  readonly espece: string;
  readonly niveauAuDepot: number;
  /** Ce qu'il vaut maintenant. Plafonné à 100 comme `rendre_pension`. */
  readonly niveau: number;
  readonly niveauxGagnes: number;
  /** « en attente », « 3 jours », « 35 jours ». */
  readonly sejour: string;
  /** Combien de jours avant le prochain niveau. `null` quand il attend
   *  d'être pris, ou quand le plafond est atteint — dans les deux cas
   *  il n'y a pas de prochain niveau à annoncer. */
  readonly joursAvantLeProchain: number | null;
  readonly auPlafond: boolean;
  readonly enAttente: boolean;
  readonly tarif: number;
  /** De quoi dessiner la barre du séjour, ou `null` quand il n'y a
   *  rien à mesurer — un séjour que la pension n'a pas encore pris.
   *
   *  ── POURQUOI LE DOMAINE ET PAS LE CSS ──────────────────────────
   *
   *  La part remplie se calcule à partir des mêmes nombres que les
   *  phrases juste à côté. Les faire ailleurs, c'est se préparer à
   *  une barre à moitié pleine sous un texte qui dit « plafond
   *  atteint ». */
  readonly jauge: JaugeDeSejour | null;
}

/** La barre du séjour : ce qu'elle compte, et où elle en est.
 *
 *  ── ELLE CHANGE D'UNITÉ EN COURS DE ROUTE ───────────────────────────
 *
 *  Avant le premier niveau, il n'y a rien à montrer en niveaux : la
 *  barre compte les JOURS qui restent à faire. Dès le premier gagné,
 *  elle passe aux NIVEAUX, parce que c'est la limite qui compte à
 *  partir de là — dix au maximum, quelle que soit la durée.
 *
 *  Une seule barre, deux significations, et c'est voulu : le joueur
 *  regarde toujours « combien il reste avant que ça s'arrête ». */
export type JaugeDeSejour = {
  readonly quoi: "jours" | "niveaux";
  readonly fait: number;
  readonly sur: number;
};

/** La barre d'un séjour, à partir de ce qu'on sait de lui. */
function jaugeDuSejour(
  rythme: RythmeDePension,
  niveauxGagnes: number,
  auPlafond: boolean,
  enAttente: boolean,
  joursAvantLeProchain: number | null,
): JaugeDeSejour | null {
  //  RIEN À MESURER TANT QUE LA PENSION N'A PAS PRIS : l'horloge part
  //  de `accepte_le`, pas du dépôt. Une barre à zéro ferait croire
  //  qu'elle tourne.
  if (enAttente) return null;
  if (auPlafond) {
    return { quoi: "niveaux", fait: rythme.plafond, sur: rythme.plafond };
  }
  if (niveauxGagnes > 0) {
    return { quoi: "niveaux", fait: niveauxGagnes, sur: rythme.plafond };
  }
  //  AVANT LE PREMIER NIVEAU, on compte les jours du palier en cours.
  //  `joursAvantLeProchain` vaut le pas entier au jour zéro, donc la
  //  barre part bien de vide.
  const pas = rythme.joursParNiveau;
  if (pas <= 0 || joursAvantLeProchain === null) return null;
  return { quoi: "jours", fait: pas - joursAvantLeProchain, sur: pas };
}

/** Le niveau le plus haut du jeu. Même valeur que `rendre_pension`,
 *  qui écrit `least(100, niveau + gagnes)`. */
const NIVEAU_MAX = 100;

function entier(x: unknown): number {
  return typeof x === "number" && Number.isFinite(x) ? Math.trunc(x) : 0;
}

function mot(x: unknown): string {
  return typeof x === "string" ? x.trim() : "";
}

/** Relit ce que la base a rendu. Une ligne qu'on ne comprend pas est
 *  ÉCARTÉE, pas devinée : un tableau à qui il manque une ligne se
 *  remarque, un tableau avec une ligne inventée ne se remarque pas. */
export function pensionnairesDepuis(brut: unknown): readonly Pensionnaire[] {
  if (!Array.isArray(brut)) return [];
  const out: Pensionnaire[] = [];
  for (const l of brut) {
    if (typeof l !== "object" || l === null) continue;
    const r = l as Record<string, unknown>;
    const pensionId = mot(r.pensionId);
    const pseudo = mot(r.pseudo);
    if (pensionId === "" || pseudo === "") continue;
    out.push({
      pensionId,
      pseudo,
      especeId: entier(r.especeId),
      espece: mot(r.espece),
      surnom: mot(r.surnom),
      niveauAuDepot: entier(r.niveauAuDepot),
      deposeLe: mot(r.deposeLe),
      acceptePar: typeof r.acceptePar === "string" ? r.acceptePar : null,
      jours: entier(r.jours),
      niveauxGagnes: entier(r.niveauxGagnes),
      tarif: entier(r.tarif),
    });
  }
  return out;
}

/** Le pluriel français, pour un nombre de jours ou de niveaux. */
function jourOuJours(n: number): string {
  return n <= 1 ? `${n} jour` : `${n} jours`;
}

export function ligneDePensionnaire(
  p: Pensionnaire,
  rythme: RythmeDePension,
): LignePensionnaire {
  const enAttente = p.acceptePar === null;
  const niveau = Math.min(NIVEAU_MAX, p.niveauAuDepot + p.niveauxGagnes);
  const auPlafond = p.niveauxGagnes >= rythme.plafond || niveau >= NIVEAU_MAX;

  //  LE PROCHAIN NIVEAU : ce qui reste du pas en cours. Un pas de dix
  //  jours et trente-cinq jours écoulés laissent cinq jours — et PAS
  //  dix, qui serait le pas entier.
  //
  //  UN PAS ABSURDE NE DIVISE PAS. `pension_jours_par_niveau` rend 10
  //  ou 7, mais la valeur arrive du réseau : à zéro, la division
  //  donnerait l'infini, et le tableau annoncerait « dans Infinity
  //  jours ».
  const pas = rythme.joursParNiveau;
  const joursAvantLeProchain = enAttente || auPlafond || pas <= 0
    ? null
    : pas - (p.jours % pas);

  return {
    pensionId: p.pensionId,
    pseudo: p.pseudo,
    especeId: p.especeId,
    //  LE SURNOM D'ABORD : c'est le nom que son dresseur lui donne, et
    //  c'est sous ce nom qu'il le cherche dans le tableau.
    nom: p.surnom === "" ? p.espece : p.surnom,
    espece: p.espece,
    niveauAuDepot: p.niveauAuDepot,
    niveau,
    niveauxGagnes: p.niveauxGagnes,
    sejour: enAttente ? "en attente" : jourOuJours(p.jours),
    joursAvantLeProchain,
    auPlafond,
    enAttente,
    tarif: p.tarif,
    jauge: jaugeDuSejour(
      rythme,
      p.niveauxGagnes,
      auPlafond,
      enAttente,
      joursAvantLeProchain,
    ),
  };
}

/** Ce que la colonne de droite annonce en gros : « 0 / 10 j ».
 *
 *  ── UN SEUL CHIFFRE, PARCE QUE LE NIVEAU A DÉMÉNAGÉ ─────────────────
 *
 *  « niv. 5 » était ici, tout à droite, loin du nom auquel il
 *  appartient. Il est passé en pastille à côté du nom (18 décembre), et
 *  la colonne n'a plus qu'une chose à dire : où en est le temps. */
export function compteurDuSejour(l: LignePensionnaire): string {
  if (l.jauge === null) return "en attente";
  const unite = l.jauge.quoi === "jours" ? "j" : "niv.";
  return `${l.jauge.fait} / ${l.jauge.sur} ${unite}`;
}

/** La ligne sous le compteur : ce qui arrive ensuite.
 *
 *  Plus courte que `gainEnClair`, qui disait AUSSI le nombre de niveaux
 *  gagnés — ce que la barre et le compteur montrent maintenant. Répéter
 *  « 2 niveaux » sous un compteur qui affiche « 2 / 10 niv. » ne donne
 *  rien de plus à lire. */
export function prochainEnClair(l: LignePensionnaire): string {
  if (l.enAttente) return "pas encore pris";
  if (l.auPlafond) return "plafond atteint, le temps ne compte plus";
  const reste = l.joursAvantLeProchain;
  if (reste === null) return "aucun niveau pour l'instant";
  return l.niveauxGagnes === 0
    ? `premier niveau dans ${jourOuJours(reste)}`
    : `le prochain dans ${jourOuJours(reste)}`;
}

/** Le tableau entier, dans l'ordre où la base l'a rendu — le plus
 *  anciennement déposé d'abord, qui est aussi l'ordre dans lequel le
 *  gérant les prendra (`prendre_en_pension` sert le plus ancien). */
export function tableauDesPensionnaires(
  pensionnaires: readonly Pensionnaire[],
  rythme: RythmeDePension,
): readonly LignePensionnaire[] {
  return pensionnaires.map((p) => ligneDePensionnaire(p, rythme));
}

/** Ce que la ligne dit du gain, en une phrase.
 *
 *  ELLE NE DIT PAS « 0 niveau » quand il attend : « en attente » le dit
 *  déjà, et un zéro à côté se lit comme un échec plutôt que comme un
 *  séjour qui n'a pas commencé. */
export function gainEnClair(l: LignePensionnaire): string {
  if (l.enAttente) return "pas encore pris";
  if (l.niveauxGagnes === 0) {
    return l.joursAvantLeProchain === null
      ? "aucun niveau pour l'instant"
      : `aucun niveau — le premier dans ${jourOuJours(l.joursAvantLeProchain)}`;
  }
  const gagnes = l.niveauxGagnes === 1 ? "1 niveau" : `${l.niveauxGagnes} niveaux`;
  if (l.auPlafond) return `${gagnes} — c'est le plafond`;
  return `${gagnes} — le suivant dans ${jourOuJours(l.joursAvantLeProchain ?? 0)}`;
}

// ════════════════════════════════════════════════════════════════════
//  LES ŒUFS — ce que `mes_oeufs` rend, lu sans rien inventer
// ════════════════════════════════════════════════════════════════════

/** Un œuf non éclos. */
export type OeufLu = {
  readonly id: string;
  readonly origine: "sauvage" | "elevage" | "mystere";
  readonly zoneId: number | null;
  readonly mereEspeceId: number | null;
};

export type MesOeufs = {
  readonly oeufs: readonly OeufLu[];
  /** Zéro quand on peut éclore tout de suite. */
  readonly joursAvantLaProchaine: number;
};

const ORIGINES_LUES = ["sauvage", "elevage", "mystere"] as const;

/** Lit la réponse de `mes_oeufs`.
 *
 *  ── RIEN D'INVENTÉ, RIEN DE DEVINÉ ──────────────────────────────────
 *
 *  Sans laissez-passer, `mes_oeufs` rend des listes vides plutôt qu'une
 *  erreur — c'est voulu, et c'est exactement ce qu'un visiteur doit
 *  voir. Cette lecture fait pareil avec ce qu'elle ne comprend pas :
 *  elle le saute.
 *
 *  UN ŒUF SANS IDENTIFIANT OU SANS ORIGINE EST SAUTÉ. Le montrer
 *  donnerait un bouton qui ne marche pas, et le deviner donnerait une
 *  éclosion de travers.
 *
 *  LES JOURS RESTANTS TOMBENT À ZÉRO quand on ne sait pas les lire :
 *  le bouton s'affiche, et c'est la base qui tranche. Mieux vaut un
 *  refus au journal qu'un bouton éteint à tort, qui ferait croire à un
 *  délai qui n'existe pas. */
export function lireMesOeufs(brut: unknown): MesOeufs {
  const vide: MesOeufs = { oeufs: [], joursAvantLaProchaine: 0 };
  if (typeof brut !== "object" || brut === null) return vide;
  const o = brut as Record<string, unknown>;

  const lus: OeufLu[] = [];
  if (Array.isArray(o.oeufs)) {
    for (const une of o.oeufs) {
      if (typeof une !== "object" || une === null) continue;
      const u = une as Record<string, unknown>;
      const id = typeof u.id === "string" && u.id !== "" ? u.id : null;
      const origine = ORIGINES_LUES.find((x) => x === u.origine) ?? null;
      if (id === null || origine === null) continue;
      lus.push({
        id,
        origine,
        zoneId: entierDeLOeuf(u.zoneId),
        mereEspeceId: entierDeLOeuf(u.mereEspeceId),
      });
    }
  }

  const jours = entierDeLOeuf(o.joursAvantLaProchaine);
  return {
    oeufs: lus,
    joursAvantLaProchaine: jours === null || jours < 0 ? 0 : jours,
  };
}

function entierDeLOeuf(dit: unknown): number | null {
  const n = typeof dit === "string" ? Number(dit) : dit;
  return typeof n === "number" && Number.isInteger(n) ? n : null;
}
