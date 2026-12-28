// ════════════════════════════════════════════════════════════════════
//  src/navigateur/recherche-annexes.ts
//
//  Chercher dans les quinze annexes. Pur — aucun DOM, aucun réseau.
//
//  « Ajoute la possibilité de faire une recherche avancée dans les
//  annexes » — 28 décembre 2026.
//
//  Une annexe arrive découpée en BLOCS, un par titre : c'est la bonne
//  taille de réponse. Un résultat mène au paragraphe, pas en haut d'une
//  page de cent mille caractères.
//
//  ON CHERCHE COMME ON TAPE : sans accents ni casse, au début des mots
//  (« captur » trouve « capturer »), et le pluriel ne compte pas.
// ════════════════════════════════════════════════════════════════════

import type { Sommaire } from "./annexes.ts";

export type Bloc = {
  readonly titre: string;
  /** Les titres au-dessus, sans celui de la page. */
  readonly chemin: readonly string[];
  readonly texte: string;
  /** Le rang parmi les blocs de même titre : l'annexe 13 porte onze
   *  fois « L'équipe du défi ». */
  readonly rang: number;
};

export type PageLue = { readonly slug: string; readonly blocs: readonly Bloc[] };

export type Mode = "tous" | "un" | "phrase";

export type Requete = {
  readonly mots: string;
  readonly mode: Mode;
  /** Les blocs qui contiennent un de ces mots sont écartés. */
  readonly sans: string;
  readonly titresSeuls: boolean;
  /** `""` = partout, `section:Le monde`, ou `page:groupes`. */
  readonly dans: string;
};

export type Morceau = { readonly texte: string; readonly trouve: boolean };

export type Resultat = {
  readonly bloc: Bloc;
  readonly titre: readonly Morceau[];
  readonly extrait: readonly Morceau[];
  readonly points: number;
};

export type Groupe = {
  readonly slug: string;
  readonly numero: string;
  readonly titre: string;
  readonly adresse: string;
  readonly resultats: readonly Resultat[];
};

// ── plier un texte, en gardant d'où vient chaque lettre ─────────────

type Plie = { readonly plat: string; readonly vers: readonly number[] };

/** Sans accents, sans casse, ligatures ouvertes, tout le reste en
 *  espaces. `vers[i]` est la place dans l'original de la lettre `i` :
 *  « œ » en fait deux, et sans cette table le surlignage se décalerait. */
function plier(texte: string): Plie {
  let plat = "";
  const vers: number[] = [];
  for (let i = 0; i < texte.length; i++) {
    const c = texte[i].toLowerCase()
      .replace("œ", "oe").replace("æ", "ae")
      .normalize("NFD").replace(/\p{M}/gu, "");
    for (const l of c) {
      plat += /[a-z0-9]/.test(l) ? l : " ";
      vers.push(i);
    }
  }
  return { plat, vers };
}

/** Un titre réduit à ses lettres : ce qui permet de retrouver le même
 *  dans la page, quels que soient ses espaces et ses apostrophes. */
export function clefDuTitre(titre: string): string {
  return plier(titre).plat.replace(/ /g, "");
}

// ── lire la demande ─────────────────────────────────────────────────

const VIDES = new Set(
  ("a au aux ce ces d dans de des du elle en est et il je l la le les leur m ma mes mon n ne ou " +
    "par pas pour qu que qui s sa se ses son sur t ta te tes ton tu un une y").split(" "),
);

function motsDe(texte: string): string[] {
  return [...new Set(plier(texte).plat.split(/ +/).filter((m) => m !== ""))];
}

/** Les mots qui comptent : « les œufs de la pension » cherche « oeufs »
 *  et « pension ». S'il n'y a QUE des petits mots, on les garde. */
function motsUtiles(texte: string): string[] {
  const tous = motsDe(texte);
  const utiles = tous.filter((m) => !VIDES.has(m));
  return utiles.length > 0 ? utiles : tous;
}

/** Un mot en motif : au début d'un mot, le pluriel facultatif. Un
 *  NOMBRE est entier, sinon « 1 » trouverait « 15 ». */
function motif(mot: string): RegExp {
  if (/^\d+$/.test(mot)) return new RegExp(`(?<![a-z0-9])${mot}(?![a-z0-9])`, "g");
  const racine = mot.length > 3 ? mot.replace(/[sx]$/, "") : mot;
  return new RegExp(`(?<![a-z0-9])${racine}[a-z0-9]*`, "g");
}

/** Les motifs d'une demande. Vide = rien à chercher. */
function motifs(mots: string, mode: Mode): RegExp[] {
  if (mode !== "phrase") return motsUtiles(mots).map(motif);
  const suite = plier(mots).plat.trim().split(/ +/).filter((m) => m !== "");
  return suite.length === 0
    ? []
    : [new RegExp(`(?<![a-z0-9])${suite.join(" +")}(?![a-z0-9])`, "g")];
}

type Place = readonly [number, number];

function places(p: Plie, ms: readonly RegExp[]): Place[] {
  const trouvees: Place[] = [];
  for (const m of ms) {
    for (const t of p.plat.matchAll(m)) {
      trouvees.push([p.vers[t.index], p.vers[t.index + t[0].length - 1] + 1]);
    }
  }
  return trouvees.sort((a, b) => a[0] - b[0]);
}

/** Où surligner dans un texte quelconque : la page d'arrivée s'en sert
 *  avec la même règle que les résultats. */
export function placesDans(texte: string, mots: string, mode: Mode): readonly Place[] {
  return places(plier(texte), motifs(mots, mode));
}

function decouper(texte: string, ou: readonly Place[], de = 0, a = texte.length): Morceau[] {
  const sortie: Morceau[] = [];
  let ici = de;
  for (const [debut, fin] of ou) {
    if (debut < ici || fin > a) continue;
    if (debut > ici) sortie.push({ texte: texte.slice(ici, debut), trouve: false });
    sortie.push({ texte: texte.slice(debut, fin), trouve: true });
    ici = fin;
  }
  if (ici < a) sortie.push({ texte: texte.slice(ici, a), trouve: false });
  return sortie;
}

const LARGEUR = 190;

/** La phrase autour du premier mot trouvé, coupée entre deux mots. */
function extraire(texte: string, ou: readonly Place[]): Morceau[] {
  if (texte === "") return [];
  let de = Math.max(0, (ou[0]?.[0] ?? 0) - 60);
  if (de > 0) de = texte.indexOf(" ", de) + 1;
  let a = Math.min(texte.length, de + LARGEUR);
  if (a < texte.length) {
    const espace = texte.lastIndexOf(" ", a);
    if (espace > (ou[0]?.[1] ?? de)) a = espace;
  }
  const morceaux = decouper(texte, ou, de, a);
  if (de > 0) morceaux.unshift({ texte: "… ", trouve: false });
  if (a < texte.length) morceaux.push({ texte: " …", trouve: false });
  return morceaux;
}

function chercherDansLeBloc(
  bloc: Bloc,
  ms: readonly RegExp[],
  refus: readonly RegExp[],
  r: Requete,
): Resultat | null {
  const titre = plier(bloc.titre);
  const chemin = plier(bloc.chemin.join(" "));
  const texte = plier(bloc.texte);
  const champs = r.titresSeuls ? [titre] : [titre, chemin, texte];
  const dedans = (m: RegExp, p: Plie) => p.plat.search(m) !== -1;
  const trouves = ms.filter((m) => champs.some((c) => dedans(m, c)));
  if (trouves.length === 0) return null;
  if (r.mode !== "un" && trouves.length < ms.length) return null;
  //  LE CHEMIN SITUE, IL NE SUFFIT PAS : « arènes » seul ne doit pas
  //  rendre chaque bloc rangé sous ce titre.
  if (!trouves.some((m) => dedans(m, titre) || (!r.titresSeuls && dedans(m, texte)))) {
    return null;
  }
  if (refus.some((m) => [titre, chemin, texte].some((c) => dedans(m, c)))) return null;

  const dansLeTitre = places(titre, ms);
  const dansLeTexte = r.titresSeuls ? [] : places(texte, ms);
  return {
    bloc,
    titre: decouper(bloc.titre, dansLeTitre),
    extrait: extraire(bloc.texte, dansLeTexte),
    points: trouves.length * 20 +
      ms.filter((m) => dedans(m, titre)).length * 12 +
      Math.min(dansLeTexte.length, 8),
  };
}

/** Les annexes qui répondent, la meilleure d'abord. */
export function chercher(
  pages: readonly PageLue[],
  sommaire: Sommaire,
  requete: Requete,
): readonly Groupe[] {
  const ms = motifs(requete.mots, requete.mode);
  if (ms.length === 0) return [];
  const refus = motsDe(requete.sans).map(motif);
  const groupes: (Groupe & { readonly points: number })[] = [];
  for (const s of sommaire.sections) {
    for (const e of s.entrees) {
      if (e.adresse === null) continue;
      const voulue = requete.dans === "" || requete.dans === `section:${s.titre}` ||
        requete.dans === `page:${e.slug}`;
      const page = voulue ? pages.find((p) => p.slug === e.slug) : undefined;
      if (page === undefined) continue;
      const resultats = page.blocs
        .map((b) => chercherDansLeBloc(b, ms, refus, requete))
        .filter((x): x is Resultat => x !== null)
        .sort((a, b) => b.points - a.points);
      if (resultats.length === 0) continue;
      const { slug, numero, titre, adresse } = e;
      //  L'ANNEXE DONT C'EST LE SUJET PASSE DEVANT : « arène » mène
      //  d'abord à celle des arènes, pas à celle qui les cite.
      const nom = plier(titre).plat;
      const sujet = ms.filter((m) => nom.search(m) !== -1).length;
      const points = resultats[0].points + sujet * 15;
      groupes.push({ slug, numero, titre, adresse, resultats, points });
    }
  }
  return groupes.sort((a, b) => b.points - a.points);
}

// ── l'adresse d'un résultat ─────────────────────────────────────────

export type Arrivee = {
  readonly clef: string;
  readonly rang: number;
  readonly mots: string;
  readonly mode: Mode;
};

export function ancreDe(bloc: Bloc, r: Requete): string {
  const p = new URLSearchParams({
    trouve: clefDuTitre(bloc.titre),
    rang: String(bloc.rang),
    mots: r.mots.trim(),
    mode: r.mode,
  });
  return `#${p}`;
}

/** Ce que l'adresse demande, ou `null` : une ancre ordinaire n'est pas
 *  une recherche. */
export function arriveeDepuis(ancre: string): Arrivee | null {
  const p = new URLSearchParams(ancre.replace(/^#/, ""));
  const clef = p.get("trouve");
  if (clef === null || clef === "") return null;
  const rang = Number(p.get("rang"));
  const mode = p.get("mode");
  return {
    clef,
    rang: Number.isInteger(rang) && rang > 0 ? rang : 0,
    mots: p.get("mots") ?? "",
    mode: mode === "un" || mode === "phrase" ? mode : "tous",
  };
}
