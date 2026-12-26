// ════════════════════════════════════════════════════════════════════
//  src/navigateur/bilan.ts
//
//  Ce que le module au-dessus du premier message a besoin de savoir, et
//  rien de plus. Aucun DOM, aucun réseau : on reçoit ce que la base a
//  rendu, on rend des colonnes prêtes à dessiner.
//
//  ── POURQUOI LA LECTURE EST SI MÉFIANTE ──────────────────────────────
//
//  Ces lignes viennent d'une API publique, lue avec la clé publiable.
//  Une ligne mal formée ne doit pas emporter la page : elle doit
//  disparaître, et les autres rester. Un joueur qui perd une ligne de
//  son bilan le signale ; un joueur devant une page blanche croit que
//  le forum est cassé.
//
//  C'est la même règle que pour le catalogue : **une panne de données
//  n'est pas une panne de page.**
// ════════════════════════════════════════════════════════════════════

import {
  cumuler,
  type Effets,
  type Evenement,
  type LigneRegistre,
} from "../domaine/cloture.ts";
import type { LigneEnAttente } from "../application/bilan.ts";

/** Une ligne du registre et le joueur à qui elle appartient. */
export type LigneDeJoueur = {
  readonly joueurId: string;
  readonly ligne: LigneRegistre;
};

function entier(valeur: unknown): number | null {
  return typeof valeur === "number" && Number.isFinite(valeur) ? valeur : null;
}

function entierPositif(valeur: unknown): number | null {
  const n = entier(valeur);
  return n !== null && Number.isInteger(n) && n > 0 ? n : null;
}

function texte(valeur: unknown): string | null {
  return typeof valeur === "string" && valeur !== "" ? valeur : null;
}

/** Une charge jsonb devient un événement du domaine, ou rien.
 *
 *  Les clés sont celles du domaine, en camelCase — c'est la convention
 *  posée par les fonctions SQL (`0003`), et elle tient d'un bout à
 *  l'autre : une clé mal orthographiée doit disparaître, pas se taire
 *  en rendant `undefined`. */
export function evenementDepuis(type: unknown, charge: unknown): Evenement | null {
  if (typeof charge !== "object" || charge === null) return null;
  const c = charge as Record<string, unknown>;

  switch (type) {
    case "croise": {
      const especeId = entierPositif(c.especeId);
      return especeId === null ? null : { type: "croise", especeId };
    }
    case "capture": {
      const especeId = entierPositif(c.especeId);
      const niveau = entierPositif(c.niveau);
      if (especeId === null || niveau === null) return null;
      //  LE SEXE EST DANS LA CHARGE DEPUIS LA 0086, et cette lecture
      //  l'écartait : le bilan ne pouvait pas l'écrire sous la capture.
      //  Seules les deux valeurs connues passent ; une autre est tue.
      const sexe = c.sexe === "m" || c.sexe === "f" ? c.sexe : undefined;
      return { type: "capture", especeId, niveau, ...(sexe === undefined ? {} : { sexe }) };
    }
    case "xp": {
      const pokemonId = texte(c.pokemonId);
      const gain = entier(c.gain);
      return pokemonId === null || gain === null ? null : { type: "xp", pokemonId, gain };
    }
    case "objet_trouve":
    case "objet_utilise": {
      const objetId = entierPositif(c.objetId);
      const quantite = entierPositif(c.quantite);
      return objetId === null || quantite === null ? null : { type, objetId, quantite };
    }
    case "oeuf_trouve": {
      //  LUS DEPUIS LE 22 DÉCEMBRE : la relève les écrivait, le bilan
      //  du sujet les sautait comme un type inconnu.
      const zoneId = entierPositif(c.zoneId);
      return zoneId === null ? null : { type: "oeuf_trouve", zoneId };
    }
    case "pokedollars": {
      const montant = entier(c.montant);
      return montant === null ? null : { type: "pokedollars", montant };
    }
    default:
      //  Un type qu'on ne connaît pas encore : une version du serveur
      //  peut en écrire un qu'une version du navigateur ignore. On la
      //  saute, on ne tombe pas.
      return null;
  }
}

/** Les lignes exploitables, dans l'ordre où la base les a rendues. */
export function lignesDepuis(donnees: unknown): readonly LigneDeJoueur[] {
  if (!Array.isArray(donnees)) return [];
  const sortie: LigneDeJoueur[] = [];
  for (const brut of donnees) {
    if (typeof brut !== "object" || brut === null) continue;
    const r = brut as Record<string, unknown>;
    const joueurId = texte(r.joueur_id);
    const messageId = entierPositif(r.message_id);
    if (joueurId === null || messageId === null) continue;
    const evenement = evenementDepuis(r.type, r.charge);
    if (evenement === null) continue;
    sortie.push({ joueurId, ligne: { messageId, evenement } });
  }
  return sortie;
}

/** Les lignes regroupées par joueur.
 *
 *  L'ordre des joueurs est celui de leur PREMIÈRE ligne — donc celui
 *  des messages. Une colonne par joueur, dans l'ordre où ils sont
 *  entrés dans le sujet, et pas dans celui d'un identifiant. */
export function parJoueur(
  lignes: readonly LigneDeJoueur[],
): ReadonlyMap<string, readonly LigneRegistre[]> {
  const par = new Map<string, LigneRegistre[]>();
  for (const { joueurId, ligne } of lignes) {
    const sien = par.get(joueurId);
    if (sien === undefined) par.set(joueurId, [ligne]);
    else sien.push(ligne);
  }
  return par;
}

/** Les identifiants qu'il faudra savoir nommer. */
export function aNommer(effets: Effets): {
  readonly especes: readonly number[];
  readonly objets: readonly number[];
} {
  const especes = new Set<number>(effets.especesCroisees);
  for (const c of effets.captures) especes.add(c.especeId);
  const objets = new Set<number>([
    ...effets.objetsAjoutes.keys(),
    ...effets.objetsConsommes.keys(),
  ]);
  return { especes: [...especes], objets: [...objets] };
}

/** Comment on écrit un identifiant qu'on n'a pas su nommer.
 *
 *  Le croisillon n'est pas décoratif : « Espèce 37 » a l'air d'une
 *  donnée, et un joueur le recopierait dans une contestation. « #37 »
 *  dit qu'il manque un nom, pas qu'il s'appelle comme ça. */
function nomme(id: number, noms: ReadonlyMap<number, string>): string {
  return noms.get(id) ?? `#${id}`;
}

export type Noms = {
  readonly especes: ReadonlyMap<number, string>;
  readonly objets: ReadonlyMap<number, string>;
  /** Les Pokémon du joueur, par identifiant.
   *
   *  `xpParPokemon` EST INDEXÉE PAR IDENTIFIANT, et le module
   *  recopiait la clé telle quelle : « EXPÉRIENCE : 3f2a7c1e-… +48 ».
   *  Trouvé le 18 novembre en habillant le bilan, jamais vu par un
   *  joueur — aucune clôture n'avait encore versé d'expérience.
   *
   *  La table peut être vide : le module la remplit avec ce qu'il a
   *  sous la main, et un Pokémon absent se dit en mots plutôt qu'en
   *  UUID. */
  readonly pokemon: ReadonlyMap<string, { readonly nom: string; readonly especeId: number }>;
};

/** Ce qu'on écrit d'un Pokémon qu'on n'a pas su nommer.
 *
 *  PAS DE CROISILLON ICI, contrairement aux espèces : « #3f2a7c1e-… »
 *  reste un UUID à l'écran. Un joueur n'a pas besoin de l'identifiant,
 *  il a besoin de savoir de qui on parle — et quand on ne le sait pas,
 *  il vaut mieux le dire. */
const POKEMON_SANS_NOM = "ton Pokémon";

/** Ce qu'un joueur a fait dans ce sujet, prêt pour `rubriquesEnAttente`. */
export function ligneEnAttente(
  pseudo: string,
  lignes: readonly LigneRegistre[],
  noms: Noms,
): LigneEnAttente {
  const e = cumuler(lignes);
  return {
    pseudo,
    captures: e.captures.map((c) => ({
      nom: nomme(c.especeId, noms.especes),
      especeId: c.especeId,
      niveau: c.niveau,
      //  LE SEXE TRAVERSE quand le registre le porte : le bilan en
      //  écran de fin de combat l'écrit sous la capture.
      ...(c.sexe === undefined ? {} : { sexe: c.sexe }),
    })),
    croisees: e.especesCroisees.map((id) => ({
      nom: nomme(id, noms.especes),
      especeId: id,
    })),
    experience: [...e.xpParPokemon].map(([pokemonId, gain]) => {
      const p = noms.pokemon.get(pokemonId);
      return {
        nom: p?.nom ?? POKEMON_SANS_NOM,
        especeId: p?.especeId ?? null,
        //  L'IDENTIFIANT TRAVERSE, et c'est par lui que le
        //  récapitulatif apparie le gain avec le membre d'équipe qui
        //  l'a fait — donc qu'il peut montrer un sprite et une jauge
        //  au lieu d'écrire « ton Pokémon +285 » (3 décembre).
        pokemonId,
        gain,
      };
    }),
    //  L'IDENTIFIANT D'OBJET TRAVERSE LUI AUSSI, et pour la même
    //  raison que celui du Pokémon : c'est par lui qu'on retrouve la
    //  vignette de l'objet. « C'est ici que je voulais tous les
    //  sprites » — 3 décembre, en pointant ce module-ci.
    ajoutes: [...e.objetsAjoutes].map(([id, quantite]) => ({
      objet: nomme(id, noms.objets),
      quantite,
      objetId: id,
    })),
    consommes: [...e.objetsConsommes].map(([id, quantite]) => ({
      objet: nomme(id, noms.objets),
      quantite,
      objetId: id,
    })),
    pokedollars: e.pokedollars,
    ...(e.oeufs.length > 0 ? { oeufs: e.oeufs.length } : {}),
  };
}

/** Le pseudo de chaque joueur : la page d'abord, le sujet ensuite.
 *
 *  ── LA PAGE RESTE LA PREMIÈRE SOURCE ─────────────────────────────────
 *
 *  Chaque message porte `post--<messageId>` et le pseudo de son auteur,
 *  et le registre porte le même `messageId`. On relie les deux là où ils
 *  se rencontrent déjà, sans une requête de plus : c'est gratuit, c'est
 *  exact, et c'est ce que le lecteur a sous les yeux.
 *
 *  ── MAIS ELLE NE SUFFISAIT PAS, ET ON L'AVAIT ÉCRIT ICI ──────────────
 *
 *  Le commentaire d'avant disait, sans y voir un défaut : « Un joueur
 *  dont aucun message n'est sur la page — une pagination plus tard — n'a
 *  pas de nom ici. Il n'a pas non plus de colonne à l'écran. »
 *
 *  C'EST EXACTEMENT CE QU'ELLE A VU. « "où j'en suis" ne lit que la
 *  page, pas le sujet entier » — 4 décembre, sur la page 25 de t1020 :
 *  les joueurs des pages précédentes avaient leurs lignes de registre
 *  lues et cumulées, puis jetées faute d'étiquette.
 *
 *  LA SECONDE SOURCE EST `mon_sujet`, depuis la 0104 : elle rend, pour
 *  ce sujet et pour lui seul, les pseudos des joueurs qui y ont une
 *  ligne. La table `joueur` reste fermée — c'est la bonne politique et
 *  on ne l'ouvre pas ; c'est une fonction qui donne, et seulement ce
 *  nom-là.
 *
 *  L'ORDRE COMPTE : la page gagne. Si quelqu'un a changé de pseudo
 *  depuis, le message affiché porte le nom sous lequel il a joué, et
 *  c'est celui que le lecteur cherche dans la colonne. */
export function pseudoParJoueur(
  lignes: readonly LigneDeJoueur[],
  pseudoDuMessage: (messageId: number) => string | null,
  pseudoDuJoueur: (joueurId: string) => string | null = () => null,
): ReadonlyMap<string, string> {
  const pseudos = new Map<string, string>();
  for (const { joueurId, ligne } of lignes) {
    if (pseudos.has(joueurId)) continue;
    const lu = pseudoDuMessage(ligne.messageId) ?? pseudoDuJoueur(joueurId);
    if (lu !== null && lu !== "") pseudos.set(joueurId, lu);
  }
  return pseudos;
}

/** Le répertoire que `mon_sujet` rend, prêt pour `pseudoParJoueur`.
 *
 *  UNE LISTE VIDE OU ABSENTE DONNE UNE FONCTION QUI NE SAIT RIEN, et le
 *  bilan retombe sur la page : c'est le cas d'une base pas encore
 *  migrée, et il faut qu'il marche. */
export function repertoireDesJoueurs(
  noms: readonly { readonly joueurId: string; readonly pseudo: string }[] | undefined,
): (joueurId: string) => string | null {
  const table = new Map((noms ?? []).map((n) => [n.joueurId, n.pseudo]));
  return (joueurId) => table.get(joueurId) ?? null;
}

/** Une colonne du module : un joueur, ses rubriques. */
export type Colonne = {
  readonly joueurId: string;
  readonly ligne: LigneEnAttente;
};

/** Les colonnes à dessiner, dans l'ordre d'entrée dans le sujet.
 *
 *  Un joueur qu'on ne sait pas nommer est écarté — voir ci-dessus. Un
 *  joueur nommé mais sans effet garde sa colonne : le module dira qu'il
 *  n'a rien à verser, comme le fait le message posté. */
export function colonnesDuBilan(
  lignes: readonly LigneDeJoueur[],
  pseudos: ReadonlyMap<string, string>,
  noms: Noms,
): readonly Colonne[] {
  const sortie: Colonne[] = [];
  for (const [joueurId, siennes] of parJoueur(lignes)) {
    const pseudo = pseudos.get(joueurId);
    if (pseudo === undefined) continue;
    sortie.push({ joueurId, ligne: ligneEnAttente(pseudo, siennes, noms) });
  }
  return sortie;
}

// ── LE BOUTON DE CLÔTURE ─────────────────────────────────────────────
//
//  Ce que le joueur LIT sur le bouton est une règle, pas du dessin : elle
//  vit donc ici, avec le reste, et pas dans le DOM. L'adaptateur ne fait
//  que peindre ce que cette fonction décide.

/** L'état du bouton de clôture, d'après le brouillon en cours. */
export type EtatDuBouton = {
  readonly demandee: boolean;
  readonly libelle: string;
  readonly note: string;
};

/** Le sujet est-il déjà clôturé ? La relève l'écrit en tête du titre
 *  (0143). Le titre du document peut porter un compteur devant : « (6) ». */
export function sujetClos(titreDuDocument: string): boolean {
  return /^(\(\d+\)\s*)?\[clôturé\]/i.test(titreDuDocument.trim());
}

/** Ce qu'affiche le bouton de clôture du module.
 *
 *  DEUX ÉTATS, ET LE SECOND DIT COMMENT REVENIR EN ARRIÈRE. Un bouton qui
 *  resterait « Clôturer le sujet » après avoir posé le mot laisserait
 *  croire qu'un second clic clôture deux fois — alors qu'il annule.
 *
 *  LES DEUX NOTES DISENT LA MÊME CHOSE : rien ne part sans le joueur.
 *  C'est la peur qu'il faut désamorcer à cet endroit précis, parce que
 *  « clôturer » sonne définitif et que le bouton est à côté d'un bilan
 *  chiffré. */
export function etatDuBoutonDeCloture(demandee: boolean): EtatDuBouton {
  return demandee
    ? {
      demandee,
      libelle: "Annuler la clôture",
      note: "C'est écrit dans ta réponse. Il reste à l'envoyer.",
    }
    : {
      demandee,
      libelle: "Clôturer le sujet",
      note: "Le mot sera écrit dans ta réponse. Rien ne part sans toi.",
    };
}
