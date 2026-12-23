// ════════════════════════════════════════════════════════════════════
//  src/navigateur/marche.ts
//
//  Le marché des dresseurs, vu de la page : relire ce que la base rend,
//  et choisir les mots. Aucun DOM.
// ════════════════════════════════════════════════════════════════════

import {
  type CarteDuMessage,
  ecrireLeGeste,
  type Geste,
  type Sorte,
} from "../domaine/marche.ts";
import { pokedollars } from "./boutique.ts";

export type CarteLue = CarteDuMessage & {
  readonly espece: string;
  readonly types: readonly string[];
  readonly chromatique: boolean;
};

export type Annonce = {
  readonly id: string;
  readonly messageId: number;
  readonly sorte: Sorte;
  readonly pseudo: string;
  readonly forumUserId: number;
  readonly carte: CarteLue;
  readonly voeuEspeceId: number | null;
  readonly voeuEspece: string | null;
  readonly voeuNiveau: number;
  readonly voeuType: string | null;
  readonly prix: number;
  readonly mot: string;
  readonly jusquAu: string;
  readonly propositions: number;
};

export type EtatDuMessage = { readonly etat: string; readonly reponseDe: number | null };

export type EtatDuMarche = {
  readonly annonces: readonly Annonce[];
  readonly messages: ReadonlyMap<number, EtatDuMessage>;
};

export type MonPokemon = CarteLue & {
  readonly id: string;
  /** « Équipe », « Boîte 3 » ou « Pension ». */
  readonly rang: string;
  /** Pourquoi il ne peut pas partir, ou `null`. */
  readonly empeche: string | null;
};

export type MonMarche = {
  readonly pokedollars: number;
  readonly pokemon: readonly MonPokemon[];
};

type Brut = Record<string, unknown>;
const objet = (v: unknown): Brut =>
  v !== null && typeof v === "object" && !Array.isArray(v) ? v as Brut : {};
const liste = (v: unknown): readonly unknown[] => Array.isArray(v) ? v : [];
const entier = (v: unknown): number | null =>
  typeof v === "number" && Number.isInteger(v) ? v : null;
const texte = (v: unknown): string => typeof v === "string" ? v : "";

function carteDepuis(v: unknown): CarteLue | null {
  const o = objet(v);
  const especeId = entier(o.especeId);
  const niveau = entier(o.niveau);
  if (especeId === null || niveau === null || texte(o.espece) === "") return null;
  return {
    especeId,
    espece: texte(o.espece),
    niveau,
    sexe: o.sexe === "m" || o.sexe === "f" ? o.sexe : "inconnu",
    surnom: texte(o.surnom) === "" ? null : texte(o.surnom),
    types: liste(o.types).filter((t): t is string => typeof t === "string"),
    chromatique: o.chromatique === true,
  };
}

/** `marche_du_sujet`, relu ligne par ligne : UNE ANNONCE ABÎMÉE
 *  DISPARAÎT, elle n'emporte pas le tableau. */
export function lireLeMarche(brut: unknown): EtatDuMarche {
  const o = objet(brut);
  const annonces = liste(o.annonces).flatMap((x): Annonce[] => {
    const a = objet(x);
    const carte = carteDepuis(a.carte);
    const sorte = a.sorte;
    const messageId = entier(a.messageId);
    if (sorte !== "echange" && sorte !== "vente" && sorte !== "don") return [];
    if (carte === null || messageId === null || texte(a.id) === "") return [];
    return [{
      id: texte(a.id),
      messageId,
      sorte,
      pseudo: texte(a.pseudo),
      forumUserId: entier(a.forumUserId) ?? 0,
      carte,
      voeuEspeceId: entier(a.voeuEspeceId),
      voeuEspece: texte(a.voeuEspece) || null,
      voeuNiveau: entier(a.voeuNiveau) ?? 1,
      voeuType: texte(a.voeuType) || null,
      prix: entier(a.prix) ?? 0,
      mot: texte(a.mot),
      jusquAu: texte(a.jusquAu),
      propositions: entier(a.propositions) ?? 0,
    }];
  });
  const messages = new Map<number, EtatDuMessage>();
  for (const x of liste(o.messages)) {
    const m = objet(x);
    const id = entier(m.messageId);
    if (id !== null) messages.set(id, { etat: texte(m.etat), reponseDe: entier(m.reponseDe) });
  }
  return { annonces, messages };
}

/** `mon_marche`, ou `null` si personne n'est connecté. */
export function lireMonMarche(brut: unknown): MonMarche | null {
  if (brut === null || brut === undefined || !Array.isArray(objet(brut).pokemon)) return null;
  const o = objet(brut);
  return {
    pokedollars: entier(o.pokedollars) ?? 0,
    pokemon: liste(o.pokemon).flatMap((x): MonPokemon[] => {
      const p = objet(x);
      const carte = carteDepuis(p);
      if (carte === null || texte(p.id) === "") return [];
      return [{
        ...carte,
        id: texte(p.id),
        rang: p.ou === "equipe"
          ? "Équipe"
          : p.ou === "pension"
          ? "Pension"
          : `Boîte ${entier(p.boite) ?? 1}`,
        empeche: texte(p.empeche) || null,
      }];
    }),
  };
}

const TYPES: Readonly<Record<string, string>> = {
  acier: "Acier",
  combat: "Combat",
  dragon: "Dragon",
  eau: "Eau",
  electrik: "Électrik",
  fee: "Fée",
  feu: "Feu",
  glace: "Glace",
  insecte: "Insecte",
  normal: "Normal",
  plante: "Plante",
  poison: "Poison",
  psy: "Psy",
  roche: "Roche",
  sol: "Sol",
  spectre: "Spectre",
  tenebres: "Ténèbres",
  vol: "Vol",
};
export const LES_TYPES: readonly (readonly [string, string])[] = Object.entries(TYPES);
export const nomDuType = (t: string): string => TYPES[t] ?? t;

export const nomDe = (c: { surnom: string | null; espece: string }): string =>
  c.surnom ?? c.espece;

/** « Niv. 14, femelle, Feu » — avec l'espèce devant quand un surnom la
 *  cache. */
export function faitsDe(c: CarteLue): string {
  return [
    ...(c.surnom === null ? [] : [c.espece]),
    `Niv. ${c.niveau}`,
    ...(c.sexe === "inconnu" ? [] : [c.sexe === "f" ? "femelle" : "mâle"]),
    ...(c.types.length === 0 ? [] : [c.types.map(nomDuType).join(" et ")]),
    ...(c.chromatique ? ["chromatique"] : []),
  ].join(", ");
}

/** Ce que l'annonce demande : le grand mot, et le petit dessous. */
export function contreQuoi(
  a: Pick<Annonce, "sorte" | "prix" | "voeuEspece" | "voeuNiveau" | "voeuType">,
): { readonly quoi: string; readonly detail: string } {
  if (a.sorte === "vente") return { quoi: pokedollars(a.prix), detail: "" };
  if (a.sorte === "don") return { quoi: "Rien", detail: "au premier qui le demande" };
  if (a.voeuEspece !== null) {
    return {
      quoi: a.voeuEspece,
      detail: a.voeuNiveau > 1 ? `à partir du niveau ${a.voeuNiveau}` : "peu importe le niveau",
    };
  }
  if (a.voeuType !== null) {
    return { quoi: `Un type ${nomDuType(a.voeuType)}`, detail: "n'importe lequel" };
  }
  return { quoi: "Ouvert à tout", detail: "aucune préférence" };
}

/** Est-ce ce qu'on demande ? `null` quand rien n'est demandé. */
export function correspond(a: Annonce, p: CarteLue): boolean | null {
  if (a.voeuEspeceId !== null) {
    return p.especeId === a.voeuEspeceId && p.niveau >= a.voeuNiveau;
  }
  return a.voeuType === null ? null : p.types.includes(a.voeuType);
}

export function avisSur(a: Annonce, p: CarteLue): string {
  const bon = correspond(a, p);
  if (bon === null) return `${a.pseudo} regarde toutes les propositions.`;
  return bon
    ? `${nomDe(p)} est ce que ${a.pseudo} cherche.`
    : `${nomDe(p)} n'est pas ce que ${a.pseudo} cherche. Tu peux le proposer quand même.`;
}

/** Pourquoi un de mes Pokémon ne peut pas partir. */
export function pourquoiPas(code: string): string {
  switch (code) {
    case "DERNIER":
      return "ton dernier Pokémon";
    case "OBSCUR":
      return "Obscur";
    case "EN_PENSION":
      return "en pension";
    case "EN_COMBAT":
      return "au combat";
    case "AU_MARCHE":
      return "déjà au marché";
    default:
      return "indisponible";
  }
}

/** La phrase entière, quand on clique quand même. « Prévoir un message
 *  d'erreur » — 23 décembre. */
export function erreurPour(p: MonPokemon): string {
  const nom = nomDe(p);
  switch (p.empeche) {
    case "DERNIER":
      return `${nom} est ton dernier Pokémon : tu ne peux pas t'en séparer. Attrapes-en un autre d'abord.`;
    case "OBSCUR":
      return `${nom} est un Pokémon Obscur : il ne se vend ni ne s'échange.`;
    case "EN_PENSION":
      return `${nom} est en pension : reprends-le d'abord.`;
    case "EN_COMBAT":
      return `${nom} est en plein combat : attends la fin.`;
    case "AU_MARCHE":
      return `${nom} est déjà au marché : retire son annonce d'abord.`;
    default:
      return `${nom} n'est pas disponible pour l'instant.`;
  }
}

export const INCONNU = "inconnu";

/** Où en est un message, dit sous sa carte. */
export function etatDit(g: Geste, etat: string | null): string {
  if (etat === null) {
    return "Le Maître du Jeu s'en occupe à son prochain passage.";
  }
  //  LA BASE N'A PAS RÉPONDU : ne rien affirmer.
  if (etat === INCONNU) return "";
  if (etat === "refus") return "Ça n'a pas pu se faire. Le Maître du Jeu t'a répondu.";
  if (g.quoi === "annonce") {
    return {
      ouverte: "Au tableau.",
      conclue: "Conclu : il a trouvé quelqu'un.",
      retiree: "Annonce retirée.",
      perimee: "Annonce expirée après trente jours.",
    }[etat] ?? "";
  }
  if (g.quoi === "propose") {
    return {
      attend: `En attente de la réponse de ${g.pseudo}.`,
      acceptee: "Acceptée : l'échange est fait.",
      refusee: "Refusée.",
      caduque: "L'annonce s'est fermée avant la réponse.",
    }[etat] ?? "";
  }
  if (g.quoi === "repond") return etat === "echange" ? "L'échange est fait." : "C'est noté.";
  if (g.quoi === "retire") return "Annonce retirée.";
  return "Conclu.";
}

const mention = (pseudo: string): string => pseudo === "" ? "" : `@"${pseudo}" `;

/** Le texte du message : une phrase qu'on lirait sans script, puis le
 *  marqueur. LA MENTION PRÉVIENT L'AUTRE JOUEUR : c'est la forme que le
 *  forum reconnaît, guillemets compris. */
export function texteDuGeste(g: Geste, espece: (id: number) => string | null): string {
  const n = (c: CarteDuMessage): string => c.surnom ?? espece(c.especeId) ?? "un Pokémon";
  const phrase = ((): string => {
    switch (g.quoi) {
      case "annonce":
        return g.sorte === "echange"
          ? `Je propose ${n(g.carte)} à l'échange.`
          : g.sorte === "vente"
          ? `Je vends ${n(g.carte)}.`
          : `Je donne ${n(g.carte)}.`;
      case "propose":
        return `${mention(g.pseudo)}Je te propose ${n(g.carte)} contre ${n(g.contre)}.`;
      case "prend":
        return g.prix > 0
          ? `${mention(g.pseudo)}Je t'achète ${n(g.carte)}.`
          : `${mention(g.pseudo)}Je veux bien ${n(g.carte)}.`;
      case "repond":
        return g.reponse === "accepte"
          ? `${mention(g.pseudo)}J'accepte ${n(g.carte)} contre ${n(g.contre)}.`
          : `${mention(g.pseudo)}Non merci pour ${n(g.carte)}.`;
      case "retire":
        return `Je retire l'annonce de ${n(g.carte)}.`;
    }
  })();
  return `${phrase}\n${ecrireLeGeste(g)}`;
}

/** Pose un geste dans la réponse. UN SEUL PAR MESSAGE : celui d'avant
 *  s'en va, avec sa phrase, et ce que le joueur a écrit reste. */
export function poserDansLaReponse(avant: string, ajout: string): string {
  const reste = avant.replace(/(?:^|\n)[^\n]*\n?\[\[WM-MARCHE:[^\]]*\]\]/g, "").trim();
  return reste === "" ? ajout : `${reste}\n\n${ajout}`;
}

/** L'espèce tapée, retrouvée sans se soucier des accents ni des
 *  capitales. */
export function especeDite(
  dit: string,
  noms: ReadonlyMap<number, string>,
): number | null {
  const clef = (t: string): string =>
    t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  const cherche = clef(dit);
  if (cherche === "") return null;
  for (const [id, nom] of noms) if (clef(nom) === cherche) return id;
  return null;
}
