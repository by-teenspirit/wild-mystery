// ════════════════════════════════════════════════════════════════════
//  src/navigateur/arbre-genealogique.ts — l'arbre généalogique, sans DOM
//
//  COUVERT PAR : arbre-genealogique.test.ts
//
//  « Ce serait cool de rajouter la possibilité de faire un arbre
//  généalogique dans la fiche de liens » — 30 décembre 2026. Puis, sur
//  les maquettes : un onglet à lui, des ronds avec image, une liste de
//  places plus un texte libre ; un arbre très chargé qui reste lisible ;
//  et une seconde vue, reliée aux arbres des autres.
//
//  Ici, ce qui se décide sans page : dans quelle rangée va chacun, par
//  quel côté, quand les ronds rétrécissent, ce qui se replie, comment
//  deux arbres qui parlent l'un de l'autre se rejoignent, et où se
//  posent les ronds de la vue reliée. La base garde ; elle ne DÉDUIT
//  rien (0209) — ce fichier non plus.
// ════════════════════════════════════════════════════════════════════

export type Personne = {
  readonly nom: string;
  /** -3 les arrière-grands-parents … 0 sa génération … +2 les petits-enfants. */
  readonly generation: number;
  /** Le mot de sa place, tel que la joueuse l'écrit. */
  readonly etiquette: string;
  /** « Côté père », « Fratrie »… ; vide : sans côté. */
  readonly cote: string;
  readonly image: string;
  /** Son numéro de membre, si c'est un personnage du forum. */
  readonly cible: number | null;
  readonly aUnArbre: boolean;
  readonly parti: boolean;
};

export type Arbre = {
  readonly pseudo: string;
  readonly avatar: string;
  readonly personnes: readonly Personne[];
};

export const PERSONNES_MAX = 40;
export const GENERATION_MIN = -3;
export const GENERATION_MAX = 2;

/** Le titre de chaque rangée, dans l'ordre de l'arbre. */
export const GENERATIONS: readonly { readonly n: number; readonly titre: string }[] = [
  { n: -3, titre: "Arrière-grands-parents" },
  { n: -2, titre: "Grands-parents" },
  { n: -1, titre: "Parents" },
  { n: 0, titre: "Sa génération" },
  { n: 1, titre: "Enfants" },
  { n: 2, titre: "Petits-enfants" },
];

/** Les places proposées dans le carnet. Le mot reste modifiable : une
 *  place qui n'y est pas s'écrit (« Autre… »), avec sa génération. */
export const PLACES: readonly { readonly mot: string; readonly generation: number }[] = [
  { mot: "arrière-grand-père", generation: -3 },
  { mot: "arrière-grand-mère", generation: -3 },
  { mot: "grand-père", generation: -2 },
  { mot: "grand-mère", generation: -2 },
  { mot: "père", generation: -1 },
  { mot: "mère", generation: -1 },
  { mot: "beau-père", generation: -1 },
  { mot: "belle-mère", generation: -1 },
  { mot: "oncle", generation: -1 },
  { mot: "tante", generation: -1 },
  { mot: "frère", generation: 0 },
  { mot: "sœur", generation: 0 },
  { mot: "demi-frère", generation: 0 },
  { mot: "demi-sœur", generation: 0 },
  { mot: "époux", generation: 0 },
  { mot: "épouse", generation: 0 },
  { mot: "cousin", generation: 0 },
  { mot: "cousine", generation: 0 },
  { mot: "beau-frère", generation: 0 },
  { mot: "belle-sœur", generation: 0 },
  { mot: "fils", generation: 1 },
  { mot: "fille", generation: 1 },
  { mot: "neveu", generation: 1 },
  { mot: "nièce", generation: 1 },
  { mot: "petit-fils", generation: 2 },
  { mot: "petite-fille", generation: 2 },
];

/** Les côtés proposés ; on peut en écrire d'autres. */
export const COTES: readonly string[] = [
  "Côté père",
  "Côté mère",
  "Par alliance",
  "Fratrie",
  "Cousins",
];

// ── lire ce que la base rend ────────────────────────────────────────

const texte = (v: unknown): string => (typeof v === "string" ? v : "");
const entier = (v: unknown): number | null =>
  typeof v === "number" && Number.isInteger(v) ? v : null;

export function personnesDepuis(brut: unknown): Personne[] {
  if (!Array.isArray(brut)) return [];
  return brut.flatMap((x) => {
    const o = x as Record<string, unknown> | null;
    if (o === null || typeof o !== "object") return [];
    const generation = entier(o.generation);
    const nom = texte(o.nom).trim();
    if (nom === "" || generation === null) return [];
    if (generation < GENERATION_MIN || generation > GENERATION_MAX) return [];
    const cible = entier(o.cible);
    const image = texte(o.image);
    return [{
      nom,
      generation,
      etiquette: texte(o.etiquette).trim(),
      cote: texte(o.cote).trim(),
      image: image.startsWith("https://") ? image : "",
      cible: cible !== null && cible > 0 ? cible : null,
      aUnArbre: o.aUnArbre === true,
      parti: o.parti === true,
    }];
  });
}

export function arbreDepuis(brut: unknown): Arbre | null {
  const o = brut as Record<string, unknown> | null;
  if (o === null || typeof o !== "object") return null;
  const personnes = personnesDepuis(o.personnes);
  if (personnes.length === 0) return null;
  const avatar = texte(o.avatar);
  return {
    pseudo: texte(o.pseudo),
    avatar: avatar.startsWith("https://") ? avatar : "",
    personnes,
  };
}

/** Les initiales d'un rond sans image : « Albert Dalziel » → « AD ». */
export function initiales(nom: string): string {
  const mots = nom.replace(/[†]/g, "").trim().split(/[\s-]+/).filter((m) => m !== "");
  const lettres = (mots.length <= 1 ? mots : [mots[0], mots[mots.length - 1]])
    .map((m) => Array.from(m)[0] ?? "");
  return lettres.join("").toUpperCase();
}

// ── la vue « Son arbre » ────────────────────────────────────────────

/** Un rond de l'arbre : une personne, ou le personnage lui-même. */
export type Rond = Personne & { readonly lui: boolean };

export type Cote = {
  readonly titre: string;
  readonly visibles: readonly Rond[];
  /** Les suivants, repliés derrière « + n ». */
  readonly replies: readonly Rond[];
};

export type Rangee = {
  readonly generation: number;
  readonly titre: string;
  readonly cotes: readonly Cote[];
  /** Plus de six personnes : les ronds passent en petit. */
  readonly serree: boolean;
};

/** Au-delà de ce nombre dans une génération, les ronds rétrécissent. */
export const SERREE_AU_DELA = 6;
/** Au-delà de ce nombre dans un côté, la fin se replie… */
export const REPLI_AU_DELA = 10;
/** … et on en garde ce nombre visibles. */
export const REPLI_VISIBLES = 8;

/** Les rangées de l'arbre, des plus anciens aux plus jeunes, chacune
 *  rangée par côté dans l'ordre où la joueuse les a écrits.
 *
 *  LE PERSONNAGE SE POSE DANS SA GÉNÉRATION, au milieu de sa fratrie :
 *  dans le côté « Fratrie » s'il existe, sinon dans le groupe sans côté.
 *  Sa génération s'affiche donc même quand elle n'a personne d'autre —
 *  un arbre sans « lui » ne dit pas de qui il est l'arbre. */
export function rangeesDeLArbre(a: Arbre): Rangee[] {
  const lui: Rond = {
    nom: a.pseudo,
    generation: 0,
    etiquette: "lui",
    cote: "",
    image: a.avatar,
    cible: null,
    aUnArbre: false,
    parti: false,
    lui: true,
  };
  return GENERATIONS.flatMap(({ n, titre }) => {
    const ici: Rond[] = a.personnes.filter((p) => p.generation === n)
      .map((p) => ({ ...p, lui: false }));
    if (n !== 0 && ici.length === 0) return [];
    //  LES CÔTÉS, dans l'ordre de leur première personne.
    let parCote = new Map<string, Rond[]>();
    for (const p of ici) {
      const cle = p.cote;
      parCote.set(cle, [...(parCote.get(cle) ?? []), p]);
    }
    if (n === 0) {
      const fratrie = [...parCote.keys()].find((c) => c.toLowerCase() === "fratrie");
      const cle = fratrie ?? "";
      const groupe = parCote.get(cle) ?? [];
      const milieu = Math.ceil(groupe.length / 2);
      const avec = [...groupe.slice(0, milieu), lui, ...groupe.slice(milieu)];
      if (parCote.has(cle)) parCote.set(cle, avec);
      else parCote = new Map([[cle, avec], ...parCote]);
    }
    const total = [...parCote.values()].reduce((s, g) => s + g.length, 0);
    const cotes: Cote[] = [...parCote.entries()].map(([titre, gens]) =>
      gens.length > REPLI_AU_DELA
        ? {
          titre,
          visibles: gens.slice(0, REPLI_VISIBLES),
          replies: gens.slice(REPLI_VISIBLES),
        }
        : { titre, visibles: gens, replies: [] }
    );
    return [{ generation: n, titre, cotes, serree: total > SERREE_AU_DELA }];
  });
}

// ── la vue reliée ───────────────────────────────────────────────────

export type Noeud = {
  readonly forumUserId: number;
  readonly pseudo: string;
  readonly avatar: string;
  readonly aUnArbre: boolean;
  /** À combien de pas du personnage de la fiche. */
  readonly pas: number;
};

export type Trait = {
  /** Qui l'a écrit, dans son arbre. */
  readonly de: number;
  readonly vers: number;
  readonly etiquette: string;
  readonly generation: number;
};

export type Famille = { readonly noeuds: readonly Noeud[]; readonly traits: readonly Trait[] };

export function familleDepuis(brut: unknown): Famille | null {
  const o = brut as Record<string, unknown> | null;
  if (o === null || typeof o !== "object") return null;
  const noeuds: Noeud[] = Array.isArray(o.noeuds)
    ? (o.noeuds as unknown[]).flatMap((x) => {
      const n = x as Record<string, unknown> | null;
      const id = entier(n?.forumUserId);
      if (n === null || id === null || id <= 0) return [];
      const avatar = texte(n.avatar);
      return [{
        forumUserId: id,
        pseudo: texte(n.pseudo) || `Membre ${id}`,
        avatar: avatar.startsWith("https://") ? avatar : "",
        aUnArbre: n.aUnArbre === true,
        pas: entier(n.pas) ?? 0,
      }];
    })
    : [];
  const ids = new Set(noeuds.map((n) => n.forumUserId));
  const traits: Trait[] = Array.isArray(o.traits)
    ? (o.traits as unknown[]).flatMap((x) => {
      const t = x as Record<string, unknown> | null;
      const de = entier(t?.de);
      const vers = entier(t?.vers);
      const generation = entier(t?.generation);
      if (t === null || de === null || vers === null || generation === null) return [];
      if (!ids.has(de) || !ids.has(vers) || de === vers) return [];
      return [{ de, vers, etiquette: texte(t.etiquette), generation }];
    })
    : [];
  return noeuds.length < 2 || traits.length === 0 ? null : { noeuds, traits };
}

/** Deux personnages reliés, avec ce que chacun a écrit de l'autre. */
export type Liaison = {
  readonly a: number;
  readonly b: number;
  /** Ce que l'un a écrit de l'autre : « de » dit que « vers » est … */
  readonly mots: readonly Trait[];
  /** Les deux l'ont écrit, et leurs générations se répondent. */
  readonly accord: boolean;
};

/** Les traits réunis par paire. Deux joueuses qui s'écrivent l'une
 *  l'autre font UNE liaison ; elle est pleine quand les deux l'ont dit
 *  et que leurs générations se répondent (l'une dit « fils », +1,
 *  l'autre « père », -1). Les mots, eux, ne se comparent pas :
 *  « demi-sœur » et « demi-frère » disent la même chose. */
export function liaisonsDe(f: Famille): Liaison[] {
  const parPaire = new Map<string, Trait[]>();
  for (const t of f.traits) {
    const [a, b] = t.de < t.vers ? [t.de, t.vers] : [t.vers, t.de];
    const cle = `${a}-${b}`;
    const deja = parPaire.get(cle) ?? [];
    //  UN SEUL MOT PAR AUTEUR ET PAR PAIRE : deux lignes pour la même
    //  personne dans un arbre ne font pas deux avis.
    if (!deja.some((d) => d.de === t.de)) parPaire.set(cle, [...deja, t]);
  }
  return [...parPaire.entries()].map(([cle, mots]) => {
    const [a, b] = cle.split("-").map(Number);
    const accord = mots.length === 2 && mots[0].generation === -mots[1].generation;
    return { a, b, mots, accord };
  });
}

/** Le mot d'une liaison vu depuis `depuis` : ce que `depuis` a écrit de
 *  l'autre s'il l'a fait ; sinon ce que l'autre a écrit, entre
 *  guillemets et signé, puisque c'est son mot à lui. */
export function motDeLaLiaison(
  l: Liaison,
  depuis: number,
  noms: ReadonlyMap<number, string>,
): string {
  const sien = l.mots.find((m) => m.de === depuis);
  const autre = l.mots.find((m) => m.de !== depuis);
  if (sien !== undefined && autre !== undefined && !l.accord) {
    return `${sien.etiquette} / ${autre.etiquette} selon ${noms.get(autre.de) ?? "l'autre"}`;
  }
  if (sien !== undefined) return sien.etiquette;
  if (autre !== undefined) {
    return `« ${autre.etiquette} » selon ${noms.get(autre.de) ?? "l'autre"}`;
  }
  return "";
}

/** Le mot court posé SUR le trait : celui de `depuis` s'il l'a écrit,
 *  sinon celui de l'autre ; les deux quand ils ne se répondent pas. Le
 *  détail — qui l'a dit — va dans la bulle du trait et dans la liste. */
export function motCourtDeLaLiaison(l: Liaison, depuis: number): string {
  const sien = l.mots.find((m) => m.de === depuis);
  const autre = l.mots.find((m) => m.de !== depuis);
  if (sien !== undefined && autre !== undefined && !l.accord) {
    return `${sien.etiquette} / ${autre.etiquette}`;
  }
  return (sien ?? autre)?.etiquette ?? "";
}

/** La boîte qui tient tous les ronds, noms compris : la vue reliée
 *  n'a pas de vide autour d'elle. */
export function cadreDuClan(
  places: ReadonlyMap<number, { readonly x: number; readonly y: number }>,
): {
  readonly x: number;
  readonly y: number;
  readonly largeur: number;
  readonly hauteur: number;
} {
  const xs = [...places.values()].map((p) => p.x);
  const ys = [...places.values()].map((p) => p.y);
  if (xs.length === 0) return { x: 0, y: 0, largeur: 720, hauteur: 420 };
  const x = Math.min(...xs) - 80;
  const y = Math.min(...ys) - 40;
  return { x, y, largeur: Math.max(...xs) + 80 - x, hauteur: Math.max(...ys) + 56 - y };
}

/** Où poser chaque rond de la vue reliée, dans une boîte `largeur` ×
 *  `hauteur`. Le personnage au centre ; ceux à un pas autour de lui, à
 *  intervalles égaux EN PARTANT DE LA GAUCHE — la boîte est plus large
 *  que haute, et deux voisins se posent à gauche et à droite plutôt
 *  qu'en colonne ; ceux à deux pas et plus, dans le prolongement de
 *  celui par qui ils arrivent. Déterministe : la même famille se
 *  dessine toujours pareil. */
export function placesDuClan(
  f: Famille,
  centre: number,
  largeur = 720,
  hauteur = 420,
): Map<number, { readonly x: number; readonly y: number }> {
  const places = new Map<number, { x: number; y: number }>();
  const cx = largeur / 2;
  const cy = hauteur / 2;
  const borner = (x: number, y: number) => ({
    x: Math.round(Math.min(largeur - 60, Math.max(60, x))),
    y: Math.round(Math.min(hauteur - 50, Math.max(36, y))),
  });
  places.set(centre, { x: cx, y: cy });
  const liaisons = liaisonsDe(f);
  const voisins = (id: number) =>
    liaisons.flatMap((l) => (l.a === id ? [l.b] : l.b === id ? [l.a] : []));
  const premiers = voisins(centre).sort((x, y) => x - y);
  const r1x = largeur * 0.24;
  const r1y = hauteur * 0.32;
  const angles = new Map<number, number>();
  premiers.forEach((id, i) => {
    const angle = Math.PI + (2 * Math.PI * i) / premiers.length;
    angles.set(id, angle);
    places.set(id, borner(cx + r1x * Math.cos(angle), cy + r1y * Math.sin(angle)));
  });
  //  LES SUIVANTS, ANNEAU PAR ANNEAU, dans le prolongement de leur
  //  premier voisin posé, à 130 px de lui.
  const PAS = 130;
  let front = premiers;
  for (let tour = 0; tour < 4 && front.length > 0; tour++) {
    const suivants: number[] = [];
    for (const parent of front) {
      const depuis = places.get(parent)!;
      const enfants = voisins(parent).filter((id) => !places.has(id) && !suivants.includes(id))
        .sort((x, y) => x - y);
      const base = angles.get(parent) ?? 0;
      enfants.forEach((id, i) => {
        const angle = base + (i - (enfants.length - 1) / 2) * 0.7;
        angles.set(id, angle);
        places.set(
          id,
          borner(depuis.x + PAS * Math.cos(angle), depuis.y + PAS * 0.8 * Math.sin(angle)),
        );
        suivants.push(id);
      });
    }
    front = suivants;
  }
  return places;
}

/** La vue reliée en lignes, pour un petit écran : d'abord ce que le
 *  personnage a de liaisons directes, puis la famille des autres. */
export function lignesDuClan(
  f: Famille,
  centre: number,
): { readonly directes: readonly string[]; readonly autres: readonly string[] } {
  const noms = new Map(f.noeuds.map((n) => [n.forumUserId, n.pseudo]));
  const liaisons = liaisonsDe(f);
  const majuscule = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  const directes = liaisons.filter((l) => l.a === centre || l.b === centre).map((l) => {
    const autre = l.a === centre ? l.b : l.a;
    return `${majuscule(motDeLaLiaison(l, centre, noms))} : ${noms.get(autre) ?? ""}`;
  });
  const autres = liaisons.filter((l) => l.a !== centre && l.b !== centre).flatMap((l) =>
    l.mots.map((m) =>
      `Dans l'arbre de ${noms.get(m.de) ?? ""} : ${noms.get(m.vers) ?? ""}, ${m.etiquette}`
    )
  );
  return { directes, autres };
}

// ── la réciproque, proposée ─────────────────────────────────────────

export type Proposition = {
  readonly forumUserId: number;
  readonly pseudo: string;
  readonly avatar: string;
  /** Le mot qu'IL a écrit : ce que je suis pour lui. */
  readonly etiquette: string;
  /** La génération où il m'a mise, depuis son arbre. */
  readonly generation: number;
};

export function propositionsDepuis(brut: unknown): Proposition[] {
  if (!Array.isArray(brut)) return [];
  return brut.flatMap((x) => {
    const o = x as Record<string, unknown> | null;
    const id = entier(o?.forumUserId);
    const generation = entier(o?.generation);
    if (o === null || id === null || generation === null) return [];
    const avatar = texte(o.avatar);
    return [{
      forumUserId: id,
      pseudo: texte(o.pseudo),
      avatar: avatar.startsWith("https://") ? avatar : "",
      etiquette: texte(o.etiquette),
      generation,
    }];
  });
}

/** La personne qu'on ajouterait à son arbre en acceptant : à la
 *  génération inverse, avec un mot de départ que la joueuse corrige.
 *  « Fils » chez lui (+1) : il est de la génération de mes parents. */
export function personneDeLaProposition(p: Proposition): Personne {
  const generation = Math.max(GENERATION_MIN, Math.min(GENERATION_MAX, -p.generation));
  const mot = p.etiquette.toLowerCase();
  const parGeneration: Readonly<Record<number, string>> = {
    [-3]: "arrière-grand-parent",
    [-2]: "grand-parent",
    [-1]: "parent",
    1: "enfant",
    2: "petit-enfant",
  };
  const etiquette = generation !== 0
    ? parGeneration[generation] ?? ""
    : /cousin/.test(mot)
    ? "cousin·e"
    : /(époux|épouse|mari|femme|conjoint|fiancé)/.test(mot)
    ? "conjoint·e"
    : /^beau|^belle/.test(mot)
    ? "beau-frère ou belle-sœur"
    : "frère ou sœur";
  return {
    nom: p.pseudo,
    generation,
    etiquette,
    cote: "",
    image: p.avatar,
    cible: p.forumUserId,
    aUnArbre: true,
    parti: false,
  };
}

// ── écrire ──────────────────────────────────────────────────────────

/** Ce qui manque à une ligne avant qu'on l'envoie, ou `null`. Les
 *  mêmes bornes que `ecrire_mon_arbre` (0209). */
export function ceQuiManque(p: Personne): string | null {
  if (p.nom.trim() === "") return "Il manque son nom.";
  if (p.nom.trim().length > 60) return "Son nom dépasse 60 caractères.";
  if (p.etiquette.trim() === "") return "Il manque sa place.";
  if (p.etiquette.trim().length > 40) return "Sa place dépasse 40 caractères.";
  if (p.generation < GENERATION_MIN || p.generation > GENERATION_MAX) {
    return "Sa génération n'est pas dans l'arbre.";
  }
  if (p.image !== "" && !p.image.startsWith("https://")) {
    return "L'image doit être une adresse en https://.";
  }
  return null;
}

/** Ce que dit un refus de la base. */
export function refusDeLArbre(code: string): string {
  const mots: Readonly<Record<string, string>> = {
    PAS_A_TOI: "Ce personnage n'est pas relié à ta session : recharge le carnet.",
    TROP_DE_LIGNES: `Un arbre tient ${PERSONNES_MAX} personnes au plus.`,
    NOM: "Une personne n'a pas de nom.",
    ETIQUETTE: "Une personne n'a pas de place.",
    GENERATION: "Une personne n'a pas de génération.",
    IMAGE: "Une image n'est pas une adresse en https://.",
  };
  const cle = Object.keys(mots).sort((x, y) => y.length - x.length).find((k) =>
    code.includes(k)
  );
  return cle === undefined
    ? "L'arbre n'a pas pu s'enregistrer. Réessaie dans un instant."
    : mots[cle];
}

/** La personne telle que `ecrire_mon_arbre` l'attend. */
export function pourLaBase(p: Personne): Record<string, unknown> {
  return {
    nom: p.nom.trim(),
    generation: p.generation,
    etiquette: p.etiquette.trim(),
    cote: p.cote.trim(),
    image: p.image.trim(),
    cible: p.cible,
    parti: p.parti,
  };
}
