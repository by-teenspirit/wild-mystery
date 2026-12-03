// ════════════════════════════════════════════════════════════════════
//  src/application/vignette-objet.ts
//
//  L'adresse de la vignette d'un objet.
//
//  « Dans les deux bilans, je voudrais afficher les sprites des
//  pokémons, de ce que j'ai trouvé au sol, de ce que j'ai dans mon
//  sac, de ce que j'ai consommé. » — 3 décembre.
//
//  ── POURQUOI UNE CARTE, ALORS QUE LES ESPÈCES N'EN ONT PAS BESOIN ───
//
//  Le sprite d'une espèce se fabrique de tête : notre dépôt, un
//  dossier, un numéro — `assets/sprites-figes/forum/359.png`. Les 955
//  l'ont, le garde-fou le vérifie, et personne n'a jamais à demander
//  si une image existe.
//
//  LES OBJETS NE SONT PAS CHEZ NOUS. Leurs images vivent dans le dépôt
//  PokeAPI, à un commit épinglé, et toutes n'y sont pas — `sweet-apple`
//  manque au commit en cours. Il faut donc savoir DEUX choses qu'on ne
//  peut pas deviner : où, et lesquelles.
//
//  ── ET POURQUOI ON NE TENTE PAS LE COUP ─────────────────────────────
//
//  La tentation est d'écrire l'adresse et de poser un `onerror` : une
//  requête ratée par vignette absente, chez chaque visiteur, à chaque
//  page — plus un clignotement. C'est le raisonnement de
//  `Sprites.adresseDObjet` dans le navigateur, et il vaut ici mot pour
//  mot. La carte dit ce qui existe ; on ne demande que ça.
//
//  ── UNE SEULE FONCTION POUR LES DEUX CÔTÉS ──────────────────────────
//
//  La relève compose le bilan posté ; le navigateur dessine le
//  récapitulatif. Les deux montrent les mêmes objets, et deux
//  fabrications d'adresse finiraient par ne plus pointer au même
//  endroit — c'est exactement ce qui est arrivé aux sprites d'espèce
//  entre le message et le panneau, et qui a coûté deux semaines
//  d'images cassées.
// ════════════════════════════════════════════════════════════════════

/** Ce que `data/vignettes-objets.json` porte, réduit à ce qui sert. */
export type CarteDesVignettes = {
  /** Le dossier, commit épinglé compris. */
  readonly base: string;
  /** Les slugs dont l'image existe à ce commit. */
  readonly slugs: readonly string[];
  /** Le slug de chaque objet du catalogue QUI A UNE IMAGE, par son
   *  identifiant.
   *
   *  ── POURQUOI DEUX CLÉS POUR UNE SEULE CARTE ────────────────────
   *
   *  Les deux lecteurs ne connaissent pas la même. Le navigateur
   *  reçoit les slugs dans `mon_sujet` (0100) ; la relève compose le
   *  bilan depuis le REGISTRE, qui compte par identifiant d'objet.
   *  Lui faire traduire id → slug voudrait dire une lecture de plus
   *  en base, par objet, à chaque bilan — pour une donnée qui ne
   *  change jamais. */
  readonly parIdentifiant: ReadonlyMap<number, string>;
};

/** La carte, relue d'un JSON quelconque. `null` au premier doute : une
 *  carte à moitié lue ferait des adresses à moitié justes, et une
 *  image cassée est pire que pas d'image. */
export function lireLaCarteDesVignettes(brut: unknown): CarteDesVignettes | null {
  if (brut === null || typeof brut !== "object") return null;
  const o = brut as Record<string, unknown>;
  const base = typeof o.base === "string" ? o.base.trim() : "";
  if (base === "") return null;
  if (!Array.isArray(o.slugs)) return null;
  const slugs = o.slugs.filter((x): x is string => typeof x === "string" && x !== "");
  if (slugs.length === 0) return null;
  //  LA TABLE PAR IDENTIFIANT PEUT MANQUER sans rendre la carte
  //  inutile : le navigateur n'en a pas besoin, et un fichier d'avant
  //  qu'elle existe doit encore servir les slugs.
  const parIdentifiant = new Map<number, string>();
  const brutId = o.parIdentifiant;
  if (brutId !== null && typeof brutId === "object" && !Array.isArray(brutId)) {
    for (const [clef, valeur] of Object.entries(brutId as Record<string, unknown>)) {
      const id = Number(clef);
      if (Number.isInteger(id) && typeof valeur === "string" && valeur !== "") {
        parIdentifiant.set(id, valeur);
      }
    }
  }
  return {
    base: base.endsWith("/") ? base.slice(0, -1) : base,
    slugs,
    parIdentifiant,
  };
}

/** L'adresse de la vignette d'un objet, par son identifiant.
 *
 *  C'est la porte de la relève : le registre compte par identifiant,
 *  et le bilan posté est composé à partir de lui. */
export function adresseParIdentifiant(
  carte: CarteDesVignettes | null,
  objetId: number | null | undefined,
): string | null {
  if (carte === null || objetId === null || objetId === undefined) return null;
  return adresseDeLaVignette(carte, carte.parIdentifiant.get(objetId));
}

/** L'adresse de la vignette d'un objet, ou `null`.
 *
 *  `null` DANS TROIS CAS, et ils se ressemblent à l'écran : pas de
 *  carte — on n'a pas pu la charger —, pas de slug — une base d'avant
 *  la 0100 ne le rend pas —, ou une image qui n'existe pas au commit
 *  épinglé. Dans les trois, l'appelant n'affiche rien plutôt qu'une
 *  image cassée. */
export function adresseDeLaVignette(
  carte: CarteDesVignettes | null,
  slug: string | undefined,
): string | null {
  if (carte === null || slug === undefined) return null;
  const propre = slug.trim();
  if (propre === "" || !carte.slugs.includes(propre)) return null;
  return `${carte.base}/${propre}.png`;
}
