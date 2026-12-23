// ════════════════════════════════════════════════════════════════════
//  src/domaine/marche.ts
//
//  La grammaire du marché des dresseurs : ce qu'un message de t92
//  demande, écrit par la page et relu par la relève.
//
//      [[WM-MARCHE:<verbe>,<champ>,<champ>,…]]
//
//  « ça poste un message avec nos pokémons et ça le met dans le sujet
//  principal » — 23 décembre 2026.
//
//  ── LA CARTE VOYAGE AVEC LE MESSAGE ─────────────────────────────────
//
//  Comme pour la pension : celui qui lit n'a pas le droit d'interroger
//  la boîte d'un autre. L'espèce, le niveau, le sexe et le surnom sont
//  donc dans le marqueur. LA RELÈVE N'EN LIT RIEN : la base retrouve
//  tout par l'identifiant.
//
//  ── PLUSIEURS GESTES PAR MESSAGE, un marqueur chacun ────────────────
//
//  « pouvoir tout faire en 1 fois » — 23 décembre. LE RANG EST LA PLACE
//  DU MARQUEUR dans le message : avec le numéro du message, il suffit à
//  savoir qu'un geste a déjà été traité.
//
//  ── TOUT CE QUI N'EST PAS UNE LETTRE OU UN CHIFFRE EST ENCODÉ ───────
//
//  Le mot du joueur est du texte libre. `encodeURIComponent` laisse
//  passer `'` et `)`, que Forumactif transforme (entités, smileys) :
//  on les encode aussi.
// ════════════════════════════════════════════════════════════════════

export type Sorte = "echange" | "vente" | "don";
export type SexeAuMarche = "m" | "f" | "inconnu";

/** De quoi dessiner un Pokémon chez quelqu'un qui ne peut pas le lire. */
export type CarteDuMessage = {
  readonly especeId: number;
  readonly niveau: number;
  readonly sexe: SexeAuMarche;
  readonly surnom: string | null;
};

/** Ce qu'on aimerait en retour. Affiché, jamais vérifié : on peut
 *  proposer autre chose, et le propriétaire tranche. */
export type Voeu =
  | { readonly quoi: "tout" }
  | { readonly quoi: "espece"; readonly especeId: number; readonly niveau: number }
  | { readonly quoi: "type"; readonly type: string };

export type Geste =
  | {
    readonly quoi: "annonce";
    readonly sorte: Sorte;
    readonly pokemonId: string;
    readonly carte: CarteDuMessage;
    readonly voeu: Voeu;
    /** Zéro hors d'une vente. */
    readonly prix: number;
    readonly mot: string;
  }
  | {
    readonly quoi: "propose";
    readonly annonceId: string;
    readonly pokemonId: string;
    readonly carte: CarteDuMessage;
    /** Celui de l'annonce. */
    readonly contre: CarteDuMessage;
    readonly pseudo: string;
  }
  | {
    readonly quoi: "prend";
    readonly annonceId: string;
    readonly carte: CarteDuMessage;
    readonly prix: number;
    readonly pseudo: string;
  }
  | {
    readonly quoi: "repond";
    readonly reponse: "accepte" | "refuse";
    /** Le numéro du message qui porte la proposition. */
    readonly propositionId: number;
    /** Sa place dans ce message, à partir de 1. */
    readonly propositionRang: number;
    /** Celui qu'on a proposé, et celui qu'on cède. */
    readonly carte: CarteDuMessage;
    readonly contre: CarteDuMessage;
    readonly pseudo: string;
  }
  | {
    readonly quoi: "retire";
    readonly annonceId: string;
    readonly carte: CarteDuMessage;
  };

/** Un marqueur est là, mais on ne sait pas le lire. Ce n'est PAS la même
 *  chose que `null` : le joueur attend une réponse. */
export type Lecture = Geste | "illisible" | null;

const MARQUEUR = /\[\[WM-MARCHE:([^\]]*)\]\]/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TYPE = /^[a-z]{3,12}$/;

export const MOT_MAX = 200;
export const PRIX_MAX = 9_999_999;

function encoder(texte: string): string {
  return encodeURIComponent(texte).replace(
    /[!'()*.~_-]/g,
    (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase(),
  );
}

function decoder(brut: string | undefined): string {
  try {
    return decodeURIComponent(brut ?? "").trim();
  } catch {
    //  UN SURNOM ABÎMÉ NE FAIT PAS TOMBER UNE VENTE.
    return "";
  }
}

const carteEcrite = (c: CarteDuMessage): readonly (string | number)[] => [
  c.especeId,
  c.niveau,
  c.sexe,
  encoder(c.surnom ?? ""),
];

/** Le marqueur d'un geste, à poser dans un message. */
export function ecrireLeGeste(g: Geste): string {
  const champs = ((): readonly (string | number)[] => {
    switch (g.quoi) {
      case "annonce":
        return [
          g.sorte,
          g.pokemonId,
          ...carteEcrite(g.carte),
          g.voeu.quoi === "espece" ? g.voeu.especeId : 0,
          g.voeu.quoi === "espece" ? g.voeu.niveau : 0,
          g.voeu.quoi === "type" ? g.voeu.type : "",
          g.prix,
          encoder(g.mot.slice(0, MOT_MAX)),
        ];
      case "propose":
        return [
          g.annonceId,
          g.pokemonId,
          ...carteEcrite(g.carte),
          ...carteEcrite(g.contre),
          encoder(g.pseudo),
        ];
      case "prend":
        return [g.annonceId, ...carteEcrite(g.carte), g.prix, encoder(g.pseudo)];
      case "repond":
        return [
          g.reponse,
          g.propositionId,
          ...carteEcrite(g.carte),
          ...carteEcrite(g.contre),
          encoder(g.pseudo),
          g.propositionRang,
        ];
      case "retire":
        return [g.annonceId, ...carteEcrite(g.carte)];
    }
  })();
  return `[[WM-MARCHE:${[g.quoi, ...champs].join(",")}]]`;
}

function entier(brut: string | undefined, min: number, max: number): number | null {
  if (brut === undefined || !/^\d{1,15}$/.test(brut)) return null;
  const n = Number(brut);
  return n >= min && n <= max ? n : null;
}

function carteLue(champs: readonly string[], de: number): CarteDuMessage | null {
  const especeId = entier(champs[de], 1, 99_999);
  const niveau = entier(champs[de + 1], 1, 100);
  if (especeId === null || niveau === null) return null;
  const sexe = champs[de + 2];
  const surnom = decoder(champs[de + 3]);
  return {
    especeId,
    niveau,
    sexe: sexe === "m" || sexe === "f" ? sexe : "inconnu",
    surnom: surnom === "" ? null : surnom,
  };
}

function voeuLu(champs: readonly string[], de: number): Voeu {
  const especeId = entier(champs[de], 1, 99_999);
  if (especeId !== null) {
    return { quoi: "espece", especeId, niveau: entier(champs[de + 1], 1, 100) ?? 1 };
  }
  //  Lu seulement dans une annonce dont le prix (champ 9) est lisible :
  //  le champ du type (8) existe donc toujours, vide au pire.
  const type = champs[de + 2];
  return TYPE.test(type) ? { quoi: "type", type } : { quoi: "tout" };
}

/** Combien de gestes un seul message peut porter. */
export const GESTES_MAX = 10;

/** Les gestes d'un message, dans l'ordre. UN MARQUEUR ABÎMÉ GARDE SA
 *  PLACE : le retirer décalerait le rang des suivants. */
export function lireLesGestes(texte: string): readonly (Geste | "illisible")[] {
  return [...texte.matchAll(/\[\[WM-MARCHE:([^\]]*)\]\]/g)].map((m) => lireUnMarqueur(m[1]));
}

/** Lit le geste d'un message. */
export function lireLeGeste(texte: string): Lecture {
  const m = MARQUEUR.exec(texte);
  return m === null ? null : lireUnMarqueur(m[1]);
}

/** Ce qu'il y a entre « [[WM-MARCHE: » et « ]] ». Un marqueur trouvé
 *  est toujours un geste ou « illisible », jamais rien. */
function lireUnMarqueur(contenu: string): Geste | "illisible" {
  const [quoi, ...c] = contenu.split(",");
  const uuid = (i: number): string | null => UUID.test(c[i] ?? "") ? c[i] : null;

  switch (quoi) {
    case "annonce": {
      const sorte = c[0];
      const pokemonId = uuid(1);
      const carte = carteLue(c, 2);
      const prix = entier(c[9], 0, PRIX_MAX);
      if (sorte !== "echange" && sorte !== "vente" && sorte !== "don") return "illisible";
      if (pokemonId === null || carte === null || prix === null) return "illisible";
      if (sorte === "vente" && prix < 1) return "illisible";
      return {
        quoi,
        sorte,
        pokemonId,
        carte,
        voeu: sorte === "echange" ? voeuLu(c, 6) : { quoi: "tout" },
        prix: sorte === "vente" ? prix : 0,
        mot: decoder(c[10]).slice(0, MOT_MAX),
      };
    }
    case "propose": {
      const annonceId = uuid(0);
      const pokemonId = uuid(1);
      const carte = carteLue(c, 2);
      const contre = carteLue(c, 6);
      if (annonceId === null || pokemonId === null || carte === null || contre === null) {
        return "illisible";
      }
      return { quoi, annonceId, pokemonId, carte, contre, pseudo: decoder(c[10]) };
    }
    case "prend": {
      const annonceId = uuid(0);
      const carte = carteLue(c, 1);
      const prix = entier(c[5], 0, PRIX_MAX);
      if (annonceId === null || carte === null || prix === null) return "illisible";
      return { quoi, annonceId, carte, prix, pseudo: decoder(c[6]) };
    }
    case "repond": {
      const reponse = c[0];
      const propositionId = entier(c[1], 1, Number.MAX_SAFE_INTEGER);
      const carte = carteLue(c, 2);
      const contre = carteLue(c, 6);
      if (reponse !== "accepte" && reponse !== "refuse") return "illisible";
      if (propositionId === null || carte === null || contre === null) return "illisible";
      return {
        quoi,
        reponse,
        propositionId,
        propositionRang: entier(c[11], 1, 999) ?? 1,
        carte,
        contre,
        pseudo: decoder(c[10]),
      };
    }
    case "retire": {
      const annonceId = uuid(0);
      const carte = carteLue(c, 1);
      return annonceId === null || carte === null ? "illisible" : { quoi, annonceId, carte };
    }
    default:
      return "illisible";
  }
}
