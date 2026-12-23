// ════════════════════════════════════════════════════════════════════
//  src/navigateur/engagements.ts
//
//  Ce que les sujets OUVERTS d'un joueur engagent de son sac. Pur —
//  aucun DOM, aucun réseau. La base calcule (`engagements_de_la_session`,
//  0146) ; ce fichier lit sa réponse et dit les phrases.
//
//  « comment va-t-on gérer la gestion du sac à travers les divers
//  sujets ouverts par le joueur par contre ? » — 23 décembre. Réponse
//  choisie : garder la règle (rien n'est réservé, la première clôture
//  consomme) et la RENDRE VISIBLE. Deux endroits la montrent :
//
//    · le carnet, « Mon sac » — la fiche d'un objet dit où il est
//      engagé, et sa case se marque quand il en manquera ;
//    · le bilan d'un sujet — un encart, pour le joueur lui-même, quand
//      un objet utilisé ICI l'est aussi AILLEURS, ou viendra à manquer.
//
//  ── LES MOTS ────────────────────────────────────────────────────────
//
//  « Engagé » et pas « réservé » : rien n'est réservé, et le mot qui
//  laisserait croire le contraire mentirait au joueur. « Il en
//  manquera » et pas « il en manque » : le sac est intact tant que rien
//  n'est clos, et c'est la clôture qui manquera de quelque chose.
// ════════════════════════════════════════════════════════════════════

export type SujetEngage = {
  readonly sujetId: number;
  readonly quantite: number;
  readonly titre: string;
  readonly zone: string;
};

export type Engagement = {
  readonly objetId: number;
  readonly enSac: number;
  readonly engage: number;
  readonly sujets: readonly SujetEngage[];
};

const entierPositif = (v: unknown): v is number => Number.isInteger(v) && (v as number) > 0;
const entierOuZero = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0;
const texte = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

/**
 * La réponse de la base, lue.
 *
 * `null` quand il n'y a rien à montrer — compte inconnu, personnage qui
 * n'est pas à la session, réponse illisible : la page n'affiche alors
 * rien, comme sans carnet. Une ligne abîmée est sautée, pas toute la
 * liste : un objet de moins vaut mieux qu'un encart qui disparaît.
 */
export function engagementsDepuis(brut: unknown): ReadonlyMap<number, Engagement> | null {
  if (typeof brut !== "object" || brut === null) return null;
  const objets = (brut as Record<string, unknown>).objets;
  if (!Array.isArray(objets)) return null;
  const sortie = new Map<number, Engagement>();
  for (const o of objets) {
    if (typeof o !== "object" || o === null) continue;
    const r = o as Record<string, unknown>;
    if (!entierPositif(r.objetId) || !entierOuZero(r.enSac) || !entierPositif(r.engage)) {
      continue;
    }
    const sujets: SujetEngage[] = [];
    for (const s of Array.isArray(r.sujets) ? r.sujets : []) {
      if (typeof s !== "object" || s === null) continue;
      const x = s as Record<string, unknown>;
      if (!entierPositif(x.sujetId) || !entierPositif(x.quantite)) continue;
      sujets.push({
        sujetId: x.sujetId,
        quantite: x.quantite,
        titre: texte(x.titre),
        zone: texte(x.zone),
      });
    }
    if (sujets.length === 0) continue;
    sortie.set(r.objetId, { objetId: r.objetId, enSac: r.enSac, engage: r.engage, sujets });
  }
  return sortie;
}

/** Combien il en manquera, si tous les sujets ouverts se closent. */
export function manquera(e: Engagement): number {
  return Math.max(0, e.engage - e.enSac);
}

/** Combien restent libres, une fois tous les sujets ouverts servis. */
export function libres(e: Engagement): number {
  return Math.max(0, e.enSac - e.engage);
}

/** Le nom d'un sujet : son titre, sinon sa zone, sinon son numéro. Le
 *  titre vient de « Mes RP », qui ne connaît pas toujours le sujet. */
export function nomDuSujet(s: SujetEngage): string {
  if (s.titre !== "") return s.titre;
  if (s.zone !== "") return s.zone;
  return `sujet n° ${s.sujetId}`;
}

/** « Au sommet du Mont ×1 · Forêt ×2 ». */
export function listeDesSujets(sujets: readonly SujetEngage[]): string {
  return sujets.map((s) => `${nomDuSujet(s)} ×${s.quantite}`).join(" · ");
}

/** Les phrases de la fiche d'un objet, dans « Mon sac ». Vide quand
 *  l'objet n'est engagé nulle part : la fiche ne dit alors rien de
 *  plus qu'avant. */
export function phrasesDuSac(e: Engagement | undefined): readonly string[] {
  if (e === undefined) return [];
  const phrases = [`Engagé dans tes sujets ouverts : ${e.engage}.`];
  const manque = manquera(e);
  phrases.push(
    manque > 0
      ? `Il en manquera ${manque} : la première clôture prendra ce qu'il y a, les suivantes attendront un rachat.`
      : `Libres : ${libres(e)}.`,
  );
  return phrases;
}

/** Ce que l'encart du bilan dit d'un objet utilisé dans CE sujet. */
export type LigneDuSujet = {
  readonly objetId: number;
  readonly ici: number;
  readonly ailleurs: readonly SujetEngage[];
  readonly enSac: number;
  readonly manquera: number;
};

/**
 * Les objets que CE sujet engage ET qui méritent d'être dits : engagés
 * aussi ailleurs, ou qui viendront à manquer.
 *
 * UN OBJET ENGAGÉ ICI SEULEMENT, ET EN QUANTITÉ SUFFISANTE, NE SORT
 * PAS. Le bilan le montre déjà dans sa colonne ; le répéter dans un
 * encart d'avertissement ferait un avertissement qui n'avertit de rien,
 * et le joueur apprendrait vite à ne plus le lire.
 */
export function lignesDuSujet(
  engagements: ReadonlyMap<number, Engagement>,
  sujetId: number,
): readonly LigneDuSujet[] {
  const sortie: LigneDuSujet[] = [];
  for (const e of engagements.values()) {
    const ici = e.sujets.find((s) => s.sujetId === sujetId);
    if (ici === undefined) continue;
    const ailleurs = e.sujets.filter((s) => s.sujetId !== sujetId);
    const manque = manquera(e);
    if (ailleurs.length === 0 && manque === 0) continue;
    sortie.push({
      objetId: e.objetId,
      ici: ici.quantite,
      ailleurs,
      enSac: e.enSac,
      manquera: manque,
    });
  }
  return sortie.sort((a, b) => b.manquera - a.manquera || a.objetId - b.objetId);
}

/** La phrase d'une ligne de l'encart. Le nom de l'objet est passé par
 *  l'appelant, qui a le catalogue. */
export function phraseDuSujet(l: LigneDuSujet, nom: string): string {
  const morceaux = [`${nom} : ${l.ici} ici`];
  if (l.ailleurs.length > 0) morceaux.push(`${listeDesSujets(l.ailleurs)} ailleurs`);
  morceaux.push(`${l.enSac} dans ton sac`);
  const debut = morceaux.join(" · ");
  return l.manquera > 0
    ? `${debut}. Il en manquera ${l.manquera} : la première clôture prendra ce qu'il y a, les suivantes attendront un rachat.`
    : `${debut}.`;
}
