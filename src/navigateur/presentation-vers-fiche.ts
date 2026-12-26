// ════════════════════════════════════════════════════════════════════
//  src/navigateur/presentation-vers-fiche.ts
//
//  COUVERT PAR : presentation-vers-fiche.test.ts ; outils/carnet.mjs —
//  « reprendre ma présentation ».
//
//  « dans identité, où sont les champs de la présentation ? surnom,
//  pronoms, date de naissance (âge), ville & région d'origine,
//  orientation sexuelle, statut civil, métier, allégeance, traits de
//  caractère. la personne peut afficher où non ces champs là et en
//  rajouter d'autres » — 26 décembre 2026.
//
//  ── CE QUE LA FICHE DE LIENS REPREND DE LA PRÉSENTATION ─────────────
//
//  La présentation vit dans un sujet du forum, pas en base. Le carnet le
//  relit (`lireUneFiche`), et ce module dit ce qui en passe dans la fiche
//  de liens : les champs d'identité sous leurs noms lisibles, les trigger
//  warnings, le faceclaim, l'histoire — son texte, ou ses moments.
//
//  LES CHAMPS DE L'ADRESSE (`h-ville`, `h-type`, `h-numero`) N'Y SONT
//  PAS : ils servent au bottin, et la liste du 26 décembre ne les nomme
//  pas.
//
//  RIEN N'EST ÉCRASÉ : ce module propose, le carnet ne remplit que ce qui
//  est vide. Une fiche de liens qu'on a retravaillée ne doit pas revenir
//  à la présentation d'un clic.
// ════════════════════════════════════════════════════════════════════

import type { Fiche } from "./fiche.ts";

/** Les champs de la présentation, sous le nom que la fiche de liens
 *  leur donne, dans l'ordre du formulaire. */
export const CHAMPS_DE_LA_PRESENTATION: readonly { readonly clef: string; readonly nom: string }[] =
  [
    { clef: "surnom", nom: "Surnom" },
    { clef: "pronoms", nom: "Pronoms" },
    { clef: "naissance", nom: "Âge" },
    { clef: "origine", nom: "Ville et région d'origine" },
    { clef: "orientation", nom: "Orientation sexuelle" },
    { clef: "statut", nom: "Statut civil" },
    { clef: "metier", nom: "Métier" },
    { clef: "allegeance", nom: "Allégeance" },
    { clef: "traits", nom: "Traits de caractère" },
  ];

/** Les champs qui s'écrivent sur plusieurs lignes dans le carnet. */
export function champLong(nom: string, valeur = ""): boolean {
  return /trait/i.test(nom) || valeur.length > 80 || valeur.includes("\n");
}

const ENTITES: Readonly<Record<string, string>> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  eacute: "é",
  egrave: "è",
  agrave: "à",
  ccedil: "ç",
  ecirc: "ê",
  ocirc: "ô",
  rsquo: "’",
  laquo: "«",
  raquo: "»",
};

/** Le texte d'une valeur de présentation : le joueur y met ses balises
 *  (« pouvoir ajouter des balises de texte comme on veut ») ; la fiche
 *  de liens échappe tout ce qu'elle publie, donc elle n'en garde que le
 *  texte. Les sauts de ligne restent. */
export function enTexte(valeur: string): string {
  return valeur
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li)>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&([a-z]+);/gi, (tout, nom: string) => ENTITES[nom.toLowerCase()] ?? tout)
    .replace(/[ \t]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export type MomentRepris = {
  readonly epoque: string;
  readonly titre: string;
  readonly texte: string;
  readonly image: string;
};

export type Reprise = {
  readonly champs: readonly { readonly champ: string; readonly valeur: string }[];
  readonly tw: string;
  readonly faceclaim: string;
  readonly texte: string;
  readonly moments: readonly MomentRepris[];
};

/** Un titre pour un moment qui n'en a pas : sa première phrase, coupée.
 *  La présentation n'a qu'une date et un texte ; la fiche de liens veut
 *  un titre. */
export function titreDuMoment(texte: string): string {
  const premiere = texte.split(/(?<=[.!?…])\s|\n/)[0]?.trim() ?? "";
  if (premiere === "") return "Un moment";
  return premiere.length <= 60 ? premiere : premiere.slice(0, 59).trimEnd() + "…";
}

export function repriseDeLaPresentation(f: Fiche): Reprise {
  const champs = CHAMPS_DE_LA_PRESENTATION.map((c) => ({
    champ: c.nom,
    valeur: enTexte(f.identite[c.clef] ?? "").slice(0, 1500),
  }));
  const moments = f.histoire.mode === "chronologie"
    ? f.histoire.moments
      .map((m) => {
        const texte = enTexte(m.texte).slice(0, 8000);
        return {
          epoque: enTexte(m.date).slice(0, 60),
          titre: titreDuMoment(texte),
          texte,
          image: /^https:\/\//.test(m.image.trim()) ? m.image.trim().slice(0, 400) : "",
        };
      })
      .filter((m) => m.texte !== "" || m.epoque !== "")
    : [];
  return {
    champs,
    tw: enTexte(f.tw).slice(0, 600),
    faceclaim: enTexte(f.joueur["j-avatar"] ?? "").slice(0, 120),
    texte: f.histoire.mode === "pave" ? enTexte(f.histoire.texte).slice(0, 6000) : "",
    moments,
  };
}

/** Ce qu'une reprise change dans les champs de la fiche : les champs qui
 *  manquent s'ajoutent (affichés s'ils ont une valeur), ceux qui existent
 *  et sont vides se remplissent, les autres ne bougent pas. Un champ se
 *  reconnaît à son nom, sans tenir compte des majuscules. */
export function champsAEcrire(
  existants: readonly { readonly champ: string; readonly valeur: string }[],
  repris: readonly { readonly champ: string; readonly valeur: string }[],
): {
  readonly nouveaux: readonly { champ: string; valeur: string; affiche: boolean }[];
  readonly remplis: readonly { champ: string; valeur: string }[];
} {
  const cle = (s: string) => s.trim().toLocaleLowerCase("fr");
  const parNom = new Map(existants.map((c) => [cle(c.champ), c]));
  const nouveaux: { champ: string; valeur: string; affiche: boolean }[] = [];
  const remplis: { champ: string; valeur: string }[] = [];
  for (const r of repris) {
    const deja = parNom.get(cle(r.champ));
    if (deja === undefined) {
      nouveaux.push({ champ: r.champ, valeur: r.valeur, affiche: r.valeur !== "" });
    } else if (deja.valeur.trim() === "" && r.valeur !== "") {
      remplis.push({ champ: deja.champ, valeur: r.valeur });
    }
  }
  return { nouveaux, remplis };
}
