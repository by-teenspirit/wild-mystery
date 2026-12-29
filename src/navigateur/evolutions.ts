// ════════════════════════════════════════════════════════════════════
//  src/navigateur/evolutions.ts
//
//  QUI PEUT ÉVOLUER, ET PAR QUOI.
//
//  « Dans le dashboard, afficher aussi les pokémons que l'on peut faire
//  évoluer (via des niveaux seulement). Les pokémons que l'on peut
//  évoluer par pierre, ça affiche dans le sac, quand on veut
//  l'utiliser, quels pokémons sont aptes. » — 3 décembre 2026.
//
//  ── DEUX QUESTIONS, ET ELLES NE SE POSENT PAS AU MÊME ENDROIT ───────
//
//  « QUI EST PRÊT ? » se pose devant son équipe, sans rien avoir en
//  main : c'est le tableau de bord. La réponse ne dépend que du niveau.
//
//  « QUI PEUT S'EN SERVIR ? » se pose une pierre à la main, dans le
//  sac. La réponse dépend de l'objet, et pas du niveau.
//
//  Les mettre au même endroit obligerait à lire une liste pour en
//  trouver l'autre. Deux fonctions, donc, et une seule lecture du
//  fichier.
//
//  ── CE QUI N'EST PAS ICI, ET POURQUOI ───────────────────────────────
//
//  LES TROIS AUTRES FAÇONS D'ÉVOLUER NE SE MONTRENT PAS. `bonheur`
//  demande cinq étoiles PUIS un niveau de plus, `attaque` demande de
//  connaître une capacité PUIS un niveau de plus, et `special` n'est
//  « pas automatisable — le staff tranche ». Annoncer « prêt » à
//  quelqu'un dont le staff décidera autrement serait une promesse, et
//  Callista a demandé les niveaux « seulement ».
//
//  ET CE N'EST PAS LA PERMISSION. Ce module décide de ce qu'on
//  AFFICHE ; c'est la relève qui relit le fichier, le niveau, le sac
//  et les étoiles avant de faire quoi que ce soit (0063, et le bloc
//  `evoluer` de `domaine/action.ts`). Un joueur qui taperait le bloc à
//  la main n'y gagnerait rien.
// ════════════════════════════════════════════════════════════════════

/** Une évolution possible, telle que `data/evolutions.json` la porte. */
export interface Evolution {
  /** L'espèce d'arrivée. */
  readonly vers: number;
  readonly nom: string;
  readonly par: "niveau" | "bonheur" | "objet" | "attaque" | "echange" | "special";
  /** Le niveau à atteindre, pour `par: "niveau"`. */
  readonly niveau?: number;
  /** L'objet à utiliser, pour `par: "objet"`. `null` s'il n'est pas au
   *  catalogue — et alors on ne peut pas le proposer dans le sac. */
  readonly objetId?: number | null;
  /** Le chemin n'est ouvert qu'à une femelle ou à un mâle (0198). */
  readonly sexe?: "m" | "f";
  /** Il faut un Pokémon de cette espèce dans ses boîtes (Babimanta). */
  readonly avecEspece?: number;
  /** Il faut un Pokémon de ce type dans ses boîtes (Pandespiègle). */
  readonly avecType?: string;
}

export type CarteDesEvolutions = ReadonlyMap<number, readonly Evolution[]>;

const PAR = ["niveau", "bonheur", "objet", "attaque", "echange", "special"] as const;

/** Lit `data/evolutions.json`.
 *
 *  ON NE FAIT PAS CONFIANCE À LA FORME, comme pour le répertoire : le
 *  fichier traverse le réseau et un `JSON.parse`, et une page qui
 *  planterait sur une clé manquante perdrait tout le carnet pour un
 *  bloc d'agrément. Une forme inattendue rend une carte vide, et les
 *  deux blocs ne paraissent pas. */
export function lireLesEvolutions(brut: unknown): CarteDesEvolutions {
  const carte = new Map<number, readonly Evolution[]>();
  const o = typeof brut === "object" && brut !== null
    ? (brut as Record<string, unknown>).evolutions
    : null;
  if (typeof o !== "object" || o === null) return carte;
  for (const [cle, valeur] of Object.entries(o as Record<string, unknown>)) {
    const de = Number(cle);
    if (!Number.isInteger(de) || de <= 0 || !Array.isArray(valeur)) continue;
    const liste: Evolution[] = [];
    for (const e of valeur) {
      if (typeof e !== "object" || e === null) continue;
      const r = e as Record<string, unknown>;
      const vers = typeof r.vers === "number" ? r.vers : 0;
      const par = typeof r.par === "string" && (PAR as readonly string[]).includes(r.par)
        ? r.par as Evolution["par"]
        : null;
      if (vers <= 0 || par === null) continue;
      liste.push({
        vers,
        nom: typeof r.nom === "string" ? r.nom : "",
        par,
        ...(typeof r.niveau === "number" ? { niveau: r.niveau } : {}),
        ...(typeof r.objetId === "number" ? { objetId: r.objetId } : {}),
        ...(r.sexe === "m" || r.sexe === "f" ? { sexe: r.sexe } : {}),
        ...(typeof r.avecEspece === "number" ? { avecEspece: r.avecEspece } : {}),
        ...(typeof r.avecType === "string" && r.avecType !== ""
          ? { avecType: r.avecType }
          : {}),
      });
    }
    if (liste.length > 0) carte.set(de, liste);
  }
  return carte;
}

/** Ce qu'un pokémon doit porter pour qu'on sache s'il est prêt. */
export interface BeteQuiPeutEvoluer {
  readonly especeId: number;
  readonly niveau: number;
  /** Un pokémon obscur n'évolue pas : sa jauge est une conscience, et
   *  c'est la purification qui l'attend, pas une forme de plus. */
  readonly obscur?: boolean;
  /** `m`, `f`, ou rien pour une espèce sans sexe. */
  readonly sexe?: string | null;
}

/** Un chemin réservé à un sexe ne s'annonce pas à l'autre. */
const bonSexe = (e: Evolution, b: BeteQuiPeutEvoluer): boolean =>
  e.sexe === undefined || b.sexe === e.sexe;

/** Une bête et les formes qu'elle peut prendre tout de suite. */
export interface PretAEvoluer<T> {
  readonly bete: T;
  readonly formes: readonly Evolution[];
}

/** Qui, dans cette liste, a déjà le niveau qu'il faut.
 *
 *  LE NIVEAU SEULEMENT, comme demandé. Une espèce peut avoir plusieurs
 *  formes d'arrivée — Évoli en a huit, Débugant trois — et on les rend
 *  TOUTES : « si le pokémon a plusieurs formes d'évolution possible,
 *  elles sont laissées à votre choix sur WM ». Choisir pour le joueur
 *  une forme qu'il garde pour toujours n'est pas à nous.
 *
 *  UN SEUIL ABSENT N'EST PAS UN SEUIL DE ZÉRO : une entrée
 *  `par: "niveau"` sans `niveau` est écartée plutôt que déclarée
 *  atteinte par tout le monde. */
export function pretsAEvoluer<T extends BeteQuiPeutEvoluer>(
  betes: readonly T[],
  carte: CarteDesEvolutions,
): PretAEvoluer<T>[] {
  const sortie: PretAEvoluer<T>[] = [];
  for (const bete of betes) {
    if (bete.obscur === true) continue;
    //  UN COMPAGNON NE SE DEVINE PAS ICI : ce repli ne voit pas les
    //  types, et c'est la base (`mes_evolutions_pretes`) qui le dit.
    const formes = (carte.get(bete.especeId) ?? []).filter((e) =>
      e.par === "niveau" && typeof e.niveau === "number" && bete.niveau >= e.niveau &&
      bonSexe(e, bete) && e.avecEspece === undefined && e.avecType === undefined
    );
    if (formes.length > 0) sortie.push({ bete, formes });
  }
  return sortie;
}

/** Qui peut se servir de CET objet, tout de suite.
 *
 *  LA PIERRE DÉCIDE, PAS LE NIVEAU : une Pierre Feu transforme un
 *  Caninos de niveau 5 comme un Caninos de niveau 60. C'est pour ça
 *  que cette liste se lit dans le SAC, l'objet en main, et pas dans le
 *  tableau de bord.
 *
 *  UN `objetId` NUL NE TROUVE PERSONNE : `data/evolutions.json` le met
 *  à `null` quand l'objet n'est pas au catalogue, et un objet qu'on ne
 *  possède pas ne se clique pas dans le sac. */
export function aptesALObjet<T extends BeteQuiPeutEvoluer>(
  objetId: number,
  betes: readonly T[],
  carte: CarteDesEvolutions,
): PretAEvoluer<T>[] {
  if (!Number.isInteger(objetId) || objetId <= 0) return [];
  const sortie: PretAEvoluer<T>[] = [];
  for (const bete of betes) {
    if (bete.obscur === true) continue;
    const formes = (carte.get(bete.especeId) ?? []).filter((e) =>
      e.par === "objet" && e.objetId === objetId && bonSexe(e, bete)
    );
    if (formes.length > 0) sortie.push({ bete, formes });
  }
  return sortie;
}

/** « Herbizarre » ou « Aquali ou Pyroli ou Voltali » : les formes
 *  d'arrivée en une phrase, pour la ligne d'une carte. */
export function formesEnClair(formes: readonly { readonly nom: string }[]): string {
  const noms = formes.map((f) => f.nom.trim()).filter((n) => n !== "");
  if (noms.length === 0) return "";
  if (noms.length === 1) return noms[0];
  return `${noms.slice(0, -1).join(", ")} ou ${noms[noms.length - 1]}`;
}

// ── LES CHEMINS VUS PAR LA BASE (0189) ───────────────────────────────
//
//  « on doit pouvoir gérer les évolutions seul dans le carnet de bord »
//  — 27 décembre. La fiche d'un Pokémon, dans Mes boîtes, montre chaque
//  forme qu'il peut prendre, ce qu'il faut pour y arriver, et ce qui
//  manque encore. C'est la base qui dit ce qui manque : elle seule voit
//  le sac, les étoiles, le niveau où elles ont été gagnées et l'heure.

export type Chemin = {
  readonly vers: number;
  readonly nom: string;
  readonly par: Evolution["par"];
  readonly niveau: number | null;
  readonly objet: string | null;
  readonly attaque: string | null;
  readonly attaqueDeType: string | null;
  readonly moment: "jour" | "nuit" | null;
  /** Le chemin n'est ouvert qu'à une femelle (`f`) ou à un mâle (`m`). */
  readonly sexe: "m" | "f" | null;
  /** Il faut un Pokémon de cette espèce dans ses boîtes (Babimanta). */
  readonly avecEspeceNom: string | null;
  /** Il faut un Pokémon de ce type dans ses boîtes (Pandespiègle). */
  readonly avecType: string | null;
  /** La forme qu'il faut avoir (Cheniti Cape Sable, 0200), en clair. */
  readonly formeNom: string | null;
  /** `aigue` ou `grave` : la nature de Toxizap (0200). */
  readonly nature: "aigue" | "grave" | null;
  /** `null` : tout est réuni. Sinon, le code de la base. */
  readonly manque: string | null;
};

export type CheminsDuPokemon = {
  /** Ce qui empêche le Pokémon lui-même, quel que soit le chemin. */
  readonly empeche: string | null;
  /** L'objet qu'il tient (0198), pour l'échange. */
  readonly objetTenu: { readonly id: number; readonly nom: string } | null;
  readonly chemins: readonly Chemin[];
};

const texte = (v: unknown): string | null => typeof v === "string" && v !== "" ? v : null;

/** La réponse de `evolutions_du_pokemon`, sans rien croire. */
export function lireLesChemins(brut: unknown): CheminsDuPokemon {
  const r = (brut ?? {}) as {
    empeche?: unknown;
    chemins?: unknown;
    objetTenu?: unknown;
    objetTenuNom?: unknown;
  };
  const chemins = Array.isArray(r.chemins) ? r.chemins : [];
  const tenu =
    typeof r.objetTenu === "number" && Number.isInteger(r.objetTenu) && r.objetTenu > 0
      ? { id: r.objetTenu, nom: texte(r.objetTenuNom) ?? `objet n° ${r.objetTenu}` }
      : null;
  return {
    empeche: texte(r.empeche),
    objetTenu: tenu,
    chemins: chemins.flatMap((x): Chemin[] => {
      const c = (x ?? {}) as Record<string, unknown>;
      const par = typeof c.par === "string" && (PAR as readonly string[]).includes(c.par)
        ? c.par as Evolution["par"]
        : null;
      if (
        typeof c.vers !== "number" || !Number.isInteger(c.vers) || c.vers <= 0 || par === null
      ) {
        return [];
      }
      return [{
        vers: c.vers,
        nom: texte(c.nom) ?? `n° ${c.vers}`,
        par,
        niveau: typeof c.niveau === "number" ? c.niveau : null,
        objet: texte(c.objet),
        attaque: texte(c.attaque),
        attaqueDeType: texte(c.attaqueDeType),
        moment: c.moment === "jour" || c.moment === "nuit" ? c.moment : null,
        sexe: c.sexe === "m" || c.sexe === "f" ? c.sexe : null,
        avecEspeceNom: texte(c.avecEspeceNom),
        avecType: texte(c.avecType),
        formeNom: texte(c.formeNom),
        nature: c.nature === "aigue" || c.nature === "grave" ? c.nature : null,
        manque: texte(c.manque),
      }];
    }),
  };
}

const MOMENT = { jour: " le jour (de 6 h à 20 h)", nuit: " la nuit (de 20 h à 6 h)" } as const;

const SEXE = { f: "Une femelle", m: "Un mâle" } as const;
const NATURES = {
  aigue: "Hardi, Brave, Rigide, Mauvais, Docile, Malin, Lâche, Pressé, Jovial, Naïf, Foufou, " +
    "Malpoli, Bizarre",
  grave: "Solo, Assuré, Relax, Timide, Sérieux, Modeste, Doux, Discret, Pudique, Calme, " +
    "Gentil, Prudent",
} as const;

/** Ce que le chemin demande, en une phrase. */
export function conditionEnClair(c: Chemin): string {
  const quand = c.moment === null ? "" : MOMENT[c.moment];
  const avec = c.avecEspeceNom !== null
    ? `, avec un ${c.avecEspeceNom} dans tes boîtes`
    : c.avecType !== null
    ? `, avec un Pokémon de type ${c.avecType} dans tes boîtes`
    : "";
  const phrase = ((): string => {
    switch (c.par) {
      case "niveau":
        return c.niveau === null
          ? (avec === ""
            ? `Quand tu veux${quand}`
            : `${avec.charAt(2).toUpperCase()}${avec.slice(3)}${quand}`)
          : `Au niveau ${c.niveau}${
            c.objet === null ? "" : `, en tenant ${c.objet}`
          }${avec}${quand}`;
      case "objet":
        return `Avec ${c.objet ?? "un objet"}, pris dans ton sac${avec}${quand}`;
      case "bonheur":
        return `Cinq étoiles de bonheur, puis un niveau de plus` +
          (c.attaqueDeType === null
            ? ""
            : `, en connaissant une attaque de type ${c.attaqueDeType}`) +
          `${avec}${quand}`;
      case "attaque":
        return `En connaissant ${
          c.attaque ?? "une attaque"
        }, puis un niveau de plus${avec}${quand}`;
      case "echange":
        return c.objet === null
          ? "En changeant de dresseur, au marché des dresseurs"
          : `En changeant de dresseur au marché, en tenant ${c.objet}`;
      case "special":
        return "D'une façon que le jeu ne vérifie pas : le staff tranche";
    }
  })();
  //  CE QU'IL EST, AVANT CE QU'IL FAIT : le sexe, la cape, la nature.
  const qui = [
    c.sexe === null ? null : SEXE[c.sexe],
    c.formeNom === null ? null : `${c.sexe === null ? "En" : "en"} ${c.formeNom}`,
    c.nature === null
      ? null
      : `${c.sexe === null && c.formeNom === null ? "D" : "d"}'une nature ${
        c.nature === "aigue" ? "« Aigüe »" : "« Grave »"
      } (${NATURES[c.nature]})`,
  ].filter((x): x is string => x !== null);
  if (qui.length === 0) return `${phrase}.`;
  return `${qui.join(", ")}, ${phrase.charAt(0).toLowerCase()}${phrase.slice(1)}.`;
}

const MANQUES: Readonly<Record<string, string>> = {
  NIVEAU: "Il n'a pas encore le niveau.",
  OBJET: "L'objet n'est pas dans ton sac.",
  OBJET_INCONNU: "Cet objet n'est pas encore en vente à Rhode.",
  ETOILES: "Il lui manque des étoiles de bonheur.",
  NIVEAU_DE_PLUS: "Il lui faut encore un niveau.",
  ATTAQUE: "Il ne connaît pas l'attaque.",
  ATTAQUE_DE_TYPE: "Il ne connaît pas d'attaque de ce type.",
  NUIT: "Il faut attendre la nuit, à partir de 20 h.",
  JOUR: "Il faut attendre le jour, à partir de 6 h.",
  ECHANGE: "Ça se fait au marché des dresseurs, pas d'ici.",
  SEXE: "Cette forme est pour l'autre sexe.",
  FORME: "Cette forme vient d'une autre cape.",
  NATURE: "Sa nature mène à l'autre forme.",
  OBJET_TENU: "Il doit tenir l'objet : donne-le-lui depuis sa fiche.",
  COMPAGNON: "Il lui faut un compagnon de cette espèce dans tes boîtes.",
  COMPAGNON_DE_TYPE: "Il te faut un Pokémon de ce type dans tes boîtes.",
  PAS_DANS_LE_SAC: "Cet objet n'est pas dans ton sac.",
  SPECIAL: "Demande-le au staff.",
  PAS_CE_CHEMIN: "Cette forme n'est pas pour lui.",
  OBSCUR: "Un Pokémon obscur n'évolue pas : il attend d'être purifié.",
  EN_PENSION: "Il est en pension : reprends-le d'abord.",
  EN_COMBAT: "Il est en plein combat.",
  AU_MARCHE: "Il est annoncé au marché : retire son annonce d'abord.",
};

/** Ce qui manque, en une phrase. Un code inconnu reste écrit tel quel :
 *  mieux vaut un mot laid qu'un silence. */
export function manqueEnClair(code: string): string {
  return MANQUES[code] ?? `Pas encore (${code}).`;
}

/** Les objets que CE Pokémon gagnerait à tenir avant un échange, et
 *  qu'on a dans le sac (0198).
 *
 *  « normalement faut mettre en place le fait qu'un pokémon puisse
 *  tenir un objet pour que à l'échange […] il puisse évoluer » — 29
 *  décembre. On ne propose que l'utile : un Onix se voit offrir la Peau
 *  Métal, pas la Potion. L'objet déjà tenu n'est pas reproposé. */
export function objetsATenirPourLEchange(
  bete: BeteQuiPeutEvoluer,
  carte: CarteDesEvolutions,
  sac: readonly { readonly objetId: number; readonly quantite: number }[],
  tenu: number | null,
): number[] {
  if (bete.obscur === true) return [];
  const enSac = new Set(sac.filter((l) => l.quantite > 0).map((l) => l.objetId));
  const ids = (carte.get(bete.especeId) ?? [])
    //  ET LE NIVEAU QUI DEMANDE UN OBJET TENU (Scalproie et l'Emblème du
    //  Général, 0200).
    .filter((e) =>
      (e.par === "echange" || e.par === "niveau") && typeof e.objetId === "number" &&
      bonSexe(e, bete)
    )
    .map((e) => e.objetId as number)
    .filter((id) => id !== tenu && enSac.has(id));
  return [...new Set(ids)];
}
