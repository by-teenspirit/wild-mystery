// ════════════════════════════════════════════════════════════════════
//  Les médailles — des succès, pas des objectifs.
//
//  « ici, ça fonctionne comme des succès par contre » — 26 novembre.
//
//  ── CE QUI LES SÉPARE DES PALIERS ───────────────────────────────────
//
//  Un objectif de palier se travaille : on sait lequel il reste, et il
//  ouvre une porte. UNE MÉDAILLE NE SE DEMANDE PAS. Elle tombe quand la
//  condition est remplie, elle ne bloque rien, et elle n'a pas d'ordre.
//  D'où ce module, qui ne sait ni « débloquer » ni « manquer » : il
//  compte, il range, et il dit ce qui est tombé.
//
//  ── POURQUOI LE CATALOGUE EST UN FICHIER, PAS DU CODE ───────────────
//
//  Les textes sont ceux de Callista : soixante-quatre relevés mot
//  pour mot sur t1012, les autres décidés avec elle le 27 décembre. Les écrire ici les ferait réécrire par la première personne
//  qui trouve une tournure plus courte. `data/medailles.json` est la
//  source, `outils/medailles.py` en dérive la table, et ce module ne
//  fait que la lire.
// ════════════════════════════════════════════════════════════════════

/** Les quatre familles de t1012, et les deux du 27 décembre. */
export type Categorie =
  | "capture"
  | "progression"
  | "rp"
  | "forum"
  | "entraide"
  | "speciale";

export type Objet = { readonly slug: string; readonly quantite: number };

export type Medaille = {
  readonly slug: string;
  readonly nom: string;
  readonly categorie: Categorie;
  /** Le texte de la condition, celui du sujet. */
  readonly condition: string;
  /** Le texte de la récompense, celui du sujet. */
  readonly recompense: string;
  /** La même récompense, lue par la machine. */
  readonly pokedollars: number;
  readonly objets: readonly Objet[];
  /** Ce que la base doit savoir compter. Nul = décernée par le staff. */
  readonly mesure: string | null;
  readonly seuil: number | null;
  /** La suite de paliers à laquelle elle appartient, s'il y en a une. */
  readonly serie?: string | null;
  readonly rangDansLaSerie?: number | null;
};

/** Une suite de médailles. `echelle` : chaque palier suit le précédent
 *  sur le même compte. `famille` : des médailles sœurs, chacune avec le
 *  sien (une par type, une par région). */
export type Serie = {
  readonly clef: string;
  readonly nom: string;
  readonly forme: "echelle" | "famille";
  readonly combien: number;
};

export type Catalogue = {
  readonly categories: readonly { clef: Categorie; nom: string; note: string }[];
  readonly series?: readonly Serie[];
  readonly medailles: readonly Medaille[];
};

/** Ce qu'un joueur a déjà : la clef, et le jour. */
export type Obtenues = ReadonlyMap<string, string>;

export type MedailleVue = {
  readonly medaille: Medaille;
  readonly obtenueLe: string | null;
};

export type Rayon = {
  readonly categorie: Categorie;
  readonly nom: string;
  readonly note: string;
  readonly medailles: readonly MedailleVue[];
  readonly obtenues: number;
  readonly total: number;
};

/** Une médaille que la relève sait voir toute seule. */
export function seCompte(m: Medaille): boolean {
  return m.mesure !== null;
}

/** Le catalogue rangé par catégorie, dans l'ordre du sujet. */
export function parRayons(c: Catalogue, obtenues: Obtenues): Rayon[] {
  return c.categories.map((cat) => {
    const medailles = c.medailles
      .filter((m) => m.categorie === cat.clef)
      .map((medaille) => ({
        medaille,
        obtenueLe: obtenues.get(medaille.slug) ?? null,
      }));
    return {
      categorie: cat.clef,
      nom: cat.nom,
      note: cat.note,
      medailles,
      obtenues: medailles.filter((m) => m.obtenueLe !== null).length,
      total: medailles.length,
    };
  });
}

/** Combien sur combien. */
export function score(c: Catalogue, obtenues: Obtenues): {
  obtenues: number;
  total: number;
} {
  //  ON COMPTE CE QUI EST AU CATALOGUE, pas ce qui est dans la carte.
  //  Une médaille retirée du sujet laisserait sa ligne en base, et un
  //  joueur afficherait 111 / 110.
  const vraies = c.medailles.filter((m) => obtenues.has(m.slug));
  return { obtenues: vraies.length, total: c.medailles.length };
}

/** Les dernières décrochées, la plus récente d'abord. C'est le bandeau
 *  de la carte dresseur, qui n'a pas la place des cent dix. */
export function lesDernieres(
  c: Catalogue,
  obtenues: Obtenues,
  combien: number,
): MedailleVue[] {
  return c.medailles
    .filter((m) => obtenues.has(m.slug))
    .map((medaille) => ({ medaille, obtenueLe: obtenues.get(medaille.slug)! }))
    .sort((a, b) => (a.obtenueLe! < b.obtenueLe! ? 1 : -1))
    .slice(0, combien);
}

/** Ce que le staff peut décerner à la main pour ce joueur : les six
 *  que la base ne voit pas, moins celles qu'il a déjà. C'est la liste
 *  du formulaire — lui présenter les cent dix l'inviterait à
 *  décerner une médaille que la relève allait poser la nuit même. */
export function aLaMain(c: Catalogue, obtenues: Obtenues): Medaille[] {
  return c.medailles.filter((m) => !seCompte(m) && !obtenues.has(m.slug));
}

/** Ce que les données ont de cassé. Vide est la réponse attendue :
 *  c'est un contrôle de construction, pas un message de joueuse. */
export function plaintes(c: Catalogue, slugsConnus: ReadonlySet<string>): string[] {
  const dits: string[] = [];
  const vus = new Set<string>();
  const familles = new Set(c.categories.map((x) => x.clef));
  for (const m of c.medailles) {
    if (vus.has(m.slug)) dits.push(`deux médailles portent la clef « ${m.slug} »`);
    vus.add(m.slug);
    if (!familles.has(m.categorie)) {
      dits.push(`« ${m.slug} » est dans une catégorie inconnue`);
    }
    if (m.condition.trim() === "") dits.push(`« ${m.slug} » n'a pas de condition`);
    //  LA MESURE ET LE SEUIL VONT ENSEMBLE : une mesure sans seuil ne
    //  se compare à rien, et la relève passerait sans rien décerner,
    //  en silence.
    if ((m.mesure === null) !== (m.seuil === null)) {
      dits.push(`« ${m.slug} » a une mesure sans seuil, ou l'inverse`);
    }
    for (const o of m.objets) {
      //  L'ERREUR QUI COÛTE LE PLUS CHER. `decerner()` lève
      //  OBJET_INCONNU et annule tout : la médaille ne tombe pas.
      if (!slugsConnus.has(o.slug)) {
        dits.push(`« ${m.slug} » verse « ${o.slug} », absent du catalogue`);
      }
      if (!Number.isInteger(o.quantite) || o.quantite < 1) {
        dits.push(`« ${m.slug} » verse une quantité absurde de « ${o.slug} »`);
      }
    }
    if (!Number.isInteger(m.pokedollars) || m.pokedollars < 0) {
      dits.push(`« ${m.slug} » verse des pokédollars absurdes`);
    }
  }
  return dits;
}
