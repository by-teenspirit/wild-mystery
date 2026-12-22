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

import type { Fossile } from "../domaine/fossile.ts";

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

// ════════════════════════════════════════════════════════════════════
//  LES FOSSILES NE VIENNENT PAS DE POKÉAPI, ET LA FOUILLE EN TROUVE
// ════════════════════════════════════════════════════════════════════
//
//  « Affiche les sprites de ce qu'on trouve au sol » — 11 décembre.
//  Fait le jour même pour les objets du catalogue, et faux pour deux
//  des cinq issues : le fossile entier et le morceau n'affichaient
//  rien.
//
//  ── CE N'ÉTAIT PAS UN OUBLI, C'ÉTAIT DEUX SOURCES ───────────────────
//
//  `parIdentifiant` ne couvre que la plage 990001+, celle du catalogue
//  de la boutique, parce qu'elle est tirée de `data/objets.json` — où
//  les fossiles ne sont pas, ils ne se vendent pas. Les fossiles
//  tiennent la plage 991001+ et leurs morceaux la 991101+, et leurs
//  images ne sont PAS chez PokéAPI : ce sont celles de Callista, dans
//  `img/fossiles/`, décidé le 7 décembre pour la planche de t99. Les
//  quatre fossiles de Galar n'existent de toute façon pas au commit
//  épinglé de PokéAPI.
//
//  Deux sources, deux bases, un seul besoin : « l'adresse de l'image
//  de cet objet ». D'où une fonction qui les réunit, plutôt qu'un
//  appelant qui essaie l'une puis l'autre — c'est l'argument de
//  l'en-tête de ce fichier, et le même défaut qu'il raconte.

/** L'adresse de l'image d'un objet, quelle que soit sa provenance.
 *  `null` quand on ne sait pas : l'appelant n'écrit alors pas de
 *  balise. */
export type AdresseDUnObjet = (objetId: number | null | undefined) => string | null;

/** LE MORCEAU MONTRÉ EST LE PREMIER DES TROIS.
 *
 *  La base ne compte que des quantités — « deux morceaux de Nautile »,
 *  pas « le 1 et le 3 » — et c'est déjà la règle de la planche :
 *  « lesquels des trois ? Les n premiers ». Un morceau trouvé, c'est
 *  n = 1, donc le premier. `centre-1.png` est ce morceau CENTRÉ dans
 *  son cadre ; `1.png` est le même à sa place dans le fossile entier,
 *  et montré seul il pendrait dans un coin. */
const PREMIER_MORCEAU = "centre-1.png";

/** Le composeur d'adresses de la relève : le catalogue ET les fossiles.
 *
 *  Les trois sources peuvent manquer indépendamment, et chaque manque
 *  ne coûte que les images qu'elle portait — jamais une fouille qui
 *  reste en file. */
/** L'adresse de la pièce, pour une fouille qui rapporte des ₽.
 *
 *  ── POURQUOI ELLE N'EST PAS DANS LE COMPOSEUR ───────────────────
 *
 *  Le composeur répond à un IDENTIFIANT d'objet ; les pokédollars
 *  n'en ont pas — ce n'est pas un objet du sac, c'est une somme
 *  inscrite au registre. Lui inventer un numéro pour le faire entrer
 *  dans la table aurait donné un identifiant qui ne correspond à rien
 *  en base, et que quelqu'un aurait fini par chercher.
 *
 *  ELLE NE DÉPEND NI DU RÉSEAU NI DU CATALOGUE : le dessin est dans
 *  le dépôt, neuf cents octets de SVG, à une adresse fixe. Elle ne
 *  peut donc pas manquer pour les raisons qui font manquer les
 *  autres. */
export function adresseDesPokedollars(racineDuDepot: string | null): string | null {
  if (racineDuDepot === null || racineDuDepot === "") return null;
  const base = racineDuDepot.endsWith("/") ? racineDuDepot : `${racineDuDepot}/`;
  return `${base}img/fouille/pokedollars.svg`;
}

/** L'image de l'œuf, dessinée pour ce forum.
 *
 *  À CÔTÉ DES POKÉDOLLARS ET POUR LA MÊME RAISON : le dessin est dans
 *  le dépôt, il n'a ni identifiant d'objet ni vignette. Le bilan du
 *  sujet s'en sert pour un œuf trouvé (22 décembre). */
export function adresseDeLOeuf(racineDuDepot: string | null): string | null {
  if (racineDuDepot === null || racineDuDepot === "") return null;
  const base = racineDuDepot.endsWith("/") ? racineDuDepot : `${racineDuDepot}/`;
  return `${base}img/fouille/oeuf.svg`;
}

export function composerLesAdresses(
  carte: CarteDesVignettes | null,
  //  LES TROIS CHAMPS DONT ON SE SERT, et pas plus : le navigateur lit
  //  `data/fossiles.json` dans sa propre forme, qui les porte aussi.
  fossiles: readonly Pick<Fossile, "id" | "morceauId" | "clef">[] | null,
  racineDuDepot: string | null,
): AdresseDUnObjet {
  //  DEUX TABLES PLATES, CONSTRUITES UNE FOIS. Le composeur est appelé
  //  une fois par fouille du passage, et parcourir quinze fossiles à
  //  chaque appel pour trouver une clef serait le genre de boucle
  //  qu'on ne remarque jamais et qui ne sert à rien.
  const parFossile = new Map<number, string>();
  if (fossiles !== null && racineDuDepot !== null && racineDuDepot !== "") {
    const base = racineDuDepot.endsWith("/") ? racineDuDepot : `${racineDuDepot}/`;
    for (const f of fossiles) {
      parFossile.set(f.id, `${base}img/fossiles/${f.clef}/entier.png`);
      parFossile.set(f.morceauId, `${base}img/fossiles/${f.clef}/${PREMIER_MORCEAU}`);
    }
  }
  return (objetId) => {
    if (objetId === null || objetId === undefined) return null;
    //  LE CATALOGUE D'ABORD, parce que c'est le cas fréquent : une
    //  fouille sur cinq donne un objet, et le fossile est « il
    //  faudrait être réellement chanceux ».
    const duCatalogue = adresseParIdentifiant(carte, objetId);
    if (duCatalogue !== null) return duCatalogue;
    return parFossile.get(objetId) ?? null;
  };
}
