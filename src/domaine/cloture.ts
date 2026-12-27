// ════════════════════════════════════════════════════════════════════
//  src/domaine/cloture.ts
//  Le rejeu du registre à la clôture d'un sujet.
//
//  COUCHE DOMAINE : aucun import. Cette fonction ne lit ni n'écrit
//  rien — on lui donne le registre et l'état du joueur, elle rend un
//  verdict. C'est la base de données qui appliquera, ou pas.
//
//  La subtilité qui justifie ce fichier : une ball TROUVÉE au message 3
//  peut être UTILISÉE au message 7. L'ordre compte, donc on rejoue.
// ════════════════════════════════════════════════════════════════════

export type Evenement =
  | {
    readonly type: "croise";
    readonly especeId: number;
    /** Écrite quand le Pokémon n'est pas commun : un objectif de palier
     *  de Sérieux les compte (0185). */
    readonly rarete?: "peu commun" | "rare";
  }
  | {
    readonly type: "capture";
    readonly especeId: number;
    readonly niveau: number;
    /** Décidé à la rencontre. Absent sur l'immense majorité des
     *  lignes — on ne l'écrit que quand il est vrai. */
    readonly chromatique?: boolean;
    /** Son sexe, décidé à la rencontre aussi (0086). Absent quand
     *  l'espèce n'en a pas — `cloturer_le_sujet` lit cette clé depuis
     *  la 0001, et la base garde alors `null`, ce qui est juste pour
     *  Métamorph. */
    readonly sexe?: "m" | "f";
    /** Son talent, par son identifiant PokéAPI. Absent quand on ne le
     *  sait pas, et la colonne reste nulle. */
    readonly talentId?: number;
  }
  | { readonly type: "xp"; readonly pokemonId: string; readonly gain: number }
  | { readonly type: "objet_utilise"; readonly objetId: number; readonly quantite: number }
  | { readonly type: "objet_trouve"; readonly objetId: number; readonly quantite: number }
  | { readonly type: "pokedollars"; readonly montant: number }
  /** Un œuf trouvé à la fouille (18 décembre). Il porte SA ZONE, parce
   *  que c'est elle qui décide de ce qui en sortira des semaines plus
   *  tard — et que l'œuf, lui, ne saura plus où il a été ramassé. */
  | { readonly type: "oeuf_trouve"; readonly zoneId: number };

export type LigneRegistre = {
  readonly messageId: number;
  readonly evenement: Evenement;
};

export type EtatDuJoueur = {
  readonly sac: ReadonlyMap<number, number>;
  readonly placesEnBoite: number;
  readonly pokedollars: number;
};

export type Manque =
  | {
    readonly quoi: "objet";
    readonly objetId: number;
    readonly demande: number;
    readonly disponible: number;
  }
  | { readonly quoi: "place"; readonly demande: number; readonly disponible: number }
  | { readonly quoi: "argent"; readonly demande: number; readonly disponible: number };

export type Effets = {
  readonly especesCroisees: readonly number[];
  readonly captures: readonly {
    readonly especeId: number;
    readonly niveau: number;
    readonly chromatique?: boolean;
    /** Son sexe, décidé à la rencontre (0086). Absent quand l'espèce
     *  n'en a pas, et la colonne reste nulle — ce qui est juste pour
     *  Métamorph. */
    readonly sexe?: "m" | "f";
    /** Son talent, par son identifiant PokéAPI. */
    readonly talentId?: number;
  }[];
  readonly xpParPokemon: ReadonlyMap<string, number>;
  readonly objetsConsommes: ReadonlyMap<number, number>;
  readonly objetsAjoutes: ReadonlyMap<number, number>;
  readonly pokedollars: number;
  /** Les œufs trouvés, par la zone où ils l'ont été (22 décembre 2026).
   *
   *  ── UNE LISTE, PAS UN COMPTEUR ──────────────────────────────────
   *
   *  Deux œufs trouvés dans deux zones différentes ne sont pas « deux
   *  œufs » : l'espèce qui en sortira dépend de la zone, et la
   *  confondre ferait éclore un Pokémon de la mauvaise table. C'est la
   *  même raison qui a fait garder `captures` en liste plutôt qu'en
   *  nombre.
   *
   *  L'ESPÈCE N'EST PAS DÉCIDÉE ICI. « le pokémon qui sort est Nv. 1 et
   *  correspond à un pokémon de la zone dans laquelle il a été
   *  trouvé » : le tirage a lieu à l'éclosion, des jours plus tard. Un
   *  œuf pose une PROMESSE, pas un Pokémon. */
  readonly oeufs: readonly {
    readonly zoneId: number;
    /** Le message où il a été trouvé. C'est la clé d'idempotence :
     *  `appliquer_cloture` traite un sujet entier, donc sans lui une
     *  clôture rejouée poserait l'œuf une seconde fois. */
    readonly messageId: number;
  }[];
};

export type Verdict =
  | { readonly possible: true; readonly effets: Effets }
  | { readonly possible: false; readonly manques: readonly Manque[] };

function ajoute(m: Map<number, number>, cle: number, n: number): void {
  m.set(cle, (m.get(cle) ?? 0) + n);
}

/**
 * Décide si un sujet peut être clôturé, et ce que ça verserait.
 *
 * Rien n'est appliqué ici. Le verdict est soit « possible », avec le
 * détail de ce qu'il faut verser, soit « impossible », avec la liste
 * de ce qui manque — c'est elle que le message de refus recopie.
 *
 * Les lignes sont rejouées dans l'ordre des messages. Deux événements
 * du même message gardent l'ordre où ils ont été écrits.
 */
export function evaluerCloture(
  lignes: readonly LigneRegistre[],
  etat: EtatDuJoueur,
): Verdict {
  const { effets, manques } = rejouer(lignes, etat);
  if (manques.length > 0) return { possible: false, manques };
  return { possible: true, effets };
}

/**
 * Ce que le registre CONTIENT, sans se demander si c'est payable.
 *
 * C'est ce que le module affiche au-dessus du premier message pendant
 * tout le RP : des faits, pas un verdict. Un joueur qui a lancé une
 * ball l'a lancée — que la clôture puisse la lui débiter ou non est une
 * autre question, et elle ne se pose qu'à la clôture (`45-…` règle 1).
 *
 * Le rejeu est le même, à une contrainte près : un sac sans fond. On ne
 * réécrit donc pas la boucle une seconde fois — c'est elle qui décide
 * de l'ordre, des doublons et des cumuls, et deux copies finiraient par
 * ne plus dire la même chose.
 */
export function cumuler(lignes: readonly LigneRegistre[]): Effets {
  return rejouer(lignes, sansContrainte(lignes)).effets;
}

/** Un état où rien ne peut manquer : le sac contient d'avance tout ce
 *  que le registre consomme, et la boîte comme la bourse sont sans
 *  fond. */
function sansContrainte(lignes: readonly LigneRegistre[]): EtatDuJoueur {
  const sac = new Map<number, number>();
  for (const { evenement } of lignes) {
    if (evenement.type === "objet_utilise") {
      sac.set(evenement.objetId, Number.MAX_SAFE_INTEGER);
    }
  }
  return { sac, placesEnBoite: Infinity, pokedollars: Infinity };
}

type Rejeu = {
  readonly effets: Effets;
  readonly manques: readonly Manque[];
};

function rejouer(
  lignes: readonly LigneRegistre[],
  etat: EtatDuJoueur,
): Rejeu {
  const ordre = [...lignes]
    .map((l, i) => ({ l, i }))
    .sort((a, b) => a.l.messageId - b.l.messageId || a.i - b.i)
    .map(({ l }) => l);

  const stock = new Map<number, number>(etat.sac);
  const consommes = new Map<number, number>();
  const ajoutes = new Map<number, number>();
  const xp = new Map<string, number>();
  const croisees: number[] = [];
  const captures: {
    especeId: number;
    niveau: number;
    chromatique?: boolean;
    sexe?: "m" | "f";
    talentId?: number;
  }[] = [];
  const manques: Manque[] = [];
  let pokedollars = 0;
  const oeufs: { zoneId: number; messageId: number }[] = [];

  for (const { evenement: e, messageId } of ordre) {
    switch (e.type) {
      case "croise":
        if (!croisees.includes(e.especeId)) croisees.push(e.especeId);
        break;

      case "capture":
        //  L'ÉCLAT SUIT JUSQU'À LA BOÎTE. Un chromatique capturé est
        //  un individu : son éclat ne se recalcule pas, il se recopie.
        captures.push({
          especeId: e.especeId,
          niveau: e.niveau,
          ...(e.chromatique === true ? { chromatique: true } : {}),
          //  LE SEXE ET LE TALENT SUIVENT POUR LA MÊME RAISON : un
          //  Pokémon capturé est un individu. Son sexe ne se retire pas
          //  au sort dans la boîte, il se recopie de la rencontre.
          ...(e.sexe !== undefined ? { sexe: e.sexe } : {}),
          ...(e.talentId !== undefined && e.talentId > 0 ? { talentId: e.talentId } : {}),
        });
        break;

      case "xp":
        xp.set(e.pokemonId, (xp.get(e.pokemonId) ?? 0) + e.gain);
        break;

      case "objet_trouve":
        ajoute(stock, e.objetId, e.quantite);
        ajoute(ajoutes, e.objetId, e.quantite);
        break;

      case "objet_utilise": {
        const dispo = stock.get(e.objetId) ?? 0;
        if (dispo < e.quantite) {
          manques.push({
            quoi: "objet",
            objetId: e.objetId,
            demande: e.quantite,
            disponible: dispo,
          });
          // on continue le rejeu : on veut TOUT ce qui manque,
          // pas seulement le premier manque rencontré.
          break;
        }
        stock.set(e.objetId, dispo - e.quantite);
        ajoute(consommes, e.objetId, e.quantite);
        break;
      }

      case "pokedollars":
        pokedollars += e.montant;
        break;

      case "oeuf_trouve":
        /*  LE MESSAGE VOYAGE AVEC L'ŒUF, et c'est le seul effet qui le
            fasse. `appliquer_cloture` traite un SUJET ENTIER : sans le
            message, deux œufs trouvés dans le même sujet seraient
            indiscernables, et une clôture rejouée en poserait d'autres.
            `oeuf_un_par_message` a besoin de cette clé.  */
        oeufs.push({ zoneId: e.zoneId, messageId });
        break;
    }
  }

  if (captures.length > etat.placesEnBoite) {
    manques.push({
      quoi: "place",
      demande: captures.length,
      disponible: etat.placesEnBoite,
    });
  }

  if (etat.pokedollars + pokedollars < 0) {
    manques.push({
      quoi: "argent",
      demande: -pokedollars,
      disponible: etat.pokedollars,
    });
  }

  return {
    manques,
    effets: {
      especesCroisees: croisees,
      captures,
      xpParPokemon: xp,
      objetsConsommes: consommes,
      objetsAjoutes: ajoutes,
      pokedollars,
      oeufs,
    },
  };
}
