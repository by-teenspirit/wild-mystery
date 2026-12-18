// ════════════════════════════════════════════════════════════════════
//  src/domaine/depot-en-pension.ts
//
//  La grammaire du marqueur de dépôt en pension, écrite par la planche
//  et relue par la relève.
//
//  ── POURQUOI UN MARQUEUR À PART, ET PAS `WM-ACTION:confier` ─────────
//
//  `action.ts` pose une règle en toutes lettres : **une seule action
//  par message**. C'est elle qui rend un message relu inoffensif, et
//  c'est pour ne pas la casser que le panier du laboratoire a reçu son
//  propre `[[WM-FOSSILE:…]]` le 8 décembre plutôt qu'un second
//  `WM-ACTION`.
//
//  Déposer deux Pokémon d'un coup est le même besoin, posé le 17
//  décembre : « comme les fossiles, on peut en déposer plusieurs ». Il
//  reçoit donc la même réponse, pour la même raison.
//
//  `[[WM-ACTION:confier:…]]` CONTINUE DE SE LIRE. Des messages en
//  portent déjà, et un message posté ne se réécrit pas. La planche
//  n'en écrit plus, la relève les comprend encore — exactement ce
//  qu'`action.ts` dit de `chercher:<lieu>`, lu alors que les lieux
//  n'existent plus.
//
//  ── CE QUE LE MARQUEUR PORTE, ET RIEN DE PLUS ───────────────────────
//
//      [[WM-PENSION:3f2a…-…|8c71…-…]]
//
//  Des identifiants de Pokémon, séparés par `|`. Pas l'espèce, pas le
//  niveau, pas le surnom : tout ça se retrouve en base, et l'écrire
//  dans le message ferait une deuxième vérité à tenir d'accord — la
//  règle que `marqueurDeFossile` s'est déjà donnée.
//
//  ── LE RANG N'EST PAS DÉCORATIF ─────────────────────────────────────
//
//  Comme pour les réveils : il donne sa place à chaque dépôt, pour que
//  le journal puisse nommer celui qui a échoué. Ici, l'idempotence
//  vient d'ailleurs — `confier_un_pokemon` refuse `DEJA_EN_PENSION`,
//  donc un message relu ne dépose pas deux fois. Le rang sert à dire
//  LEQUEL des deux a été refusé, ce qu'un message d'erreur sans rang
//  ne peut pas.
// ════════════════════════════════════════════════════════════════════

/** Un dépôt demandé : quel Pokémon, et sa place dans le marqueur. */
export type DepotDemande = {
  /** Sa place dans le marqueur, à partir de 1. */
  readonly rang: number;
  readonly pokemonId: string;
  /** Le numéro d'espèce, QUAND le marqueur le porte.
   *
   *  ── UNE INDICATION D'AFFICHAGE, ET RIEN D'AUTRE ─────────────────
   *
   *  Elle sert à une seule chose : dessiner le sprite dans l'encart du
   *  message, chez QUELQU'UN QUI N'A PAS LE DROIT de lire la boîte de
   *  l'auteur. Un visiteur qui ouvre le sujet ne peut pas interroger
   *  la base sur les Pokémon d'un autre, et c'est bien ainsi — donc
   *  l'image doit voyager avec le message.
   *
   *  LA RELÈVE NE LA LIT PAS. Elle appelle `confier_un_pokemon` avec
   *  l'identifiant, et la base retrouve l'espèce elle-même. Si les
   *  deux divergeaient — un marqueur recopié à la main, par exemple —
   *  c'est la base qui a raison, et le seul dégât est un sprite faux
   *  dans un vieux message.
   *
   *  `null` QUAND ELLE MANQUE : les marqueurs écrits avant le
   *  18 décembre n'en portent pas, et un message posté ne se réécrit
   *  pas. L'encart se dessinera sans image. */
  readonly especeId: number | null;
};

/** Ce que la relève tire d'un message.
 *
 *  `ecartees` n'est pas un détail, et c'est la leçon du 3 décembre :
 *  une demande mal formée est écartée et NOMMÉE, pour que le journal
 *  le dise. Les jeter en silence laisse un joueur devant un message
 *  sans réponse, sans que personne sache pourquoi — et c'est aussi la
 *  forme exacte de la panne du 17 décembre, où un sujet sauté
 *  ressemblait à un sujet sans rien de neuf. */
export type LectureDesDepots = {
  readonly depots: readonly DepotDemande[];
  readonly ecartees: readonly string[];
};

const MARQUEUR_DE_DEPOT = /\[\[WM-PENSION:([^\]]+)\]\]/;

/** La forme d'un identifiant de Pokémon.
 *
 *  ON VÉRIFIE LA FORME ICI, et on ne la devine pas plus loin : un
 *  identifiant abîmé par l'éditeur de Forumactif doit être écarté avec
 *  son rang, pas envoyé à la base pour en revenir en `22P02`
 *  (« invalid input syntax for type uuid »), qui ne dit rien à
 *  personne et surtout pas au joueur. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Le plafond de dépôts d'un seul message.
 *
 *  ── IL N'EST PAS LE PLAFOND DE LA PENSION ───────────────────────────
 *
 *  Celui-là vaut deux et vit en base, dans `pension_depots_max()` :
 *  c'est une règle de jeu, elle se compte toutes pensions confondues,
 *  et un séjour en cours chez un autre gérant la fait bouger. La
 *  planche la lit, la base la tient.
 *
 *  CELUI-CI EST UNE BORNE DE LECTURE. Un message qui porterait trente
 *  identifiants a été écrit à la main : on en garde deux et on dit
 *  qu'on a coupé. C'est la même prudence que `REVEILS_MAX`, et elle ne
 *  remplace pas la vérification de la base — elle empêche juste un
 *  seul message de manger un passage entier avant même d'y arriver. */
export const DEPOTS_PAR_MESSAGE_MAX = 2;

/** Le marqueur posé dans un message, entier et tel quel, ou `null`.
 *
 *  La couche Forumactif ne rend jamais un corps de message à la couche
 *  application : il lui faut donc extraire le marqueur, et la
 *  tentation est d'y recopier l'expression. Une seule, exportée —
 *  deux copies finiraient par diverger, et celle qui diverge ici
 *  ferait disparaître des dépôts sans rien dire. */
export function marqueurDeDepotPose(corps: string): string | null {
  const m = MARQUEUR_DE_DEPOT.exec(corps);
  return m === null ? null : m[0];
}

/** Lit le marqueur d'un message, ou rend `null` s'il n'y en a pas.
 *
 *  `null` est le cas NORMAL et de très loin le plus fréquent : la
 *  plupart des messages d'un sujet de pension ne sont pas des dépôts. */
export function lireLesDepots(texte: string): LectureDesDepots | null {
  const m = MARQUEUR_DE_DEPOT.exec(texte);
  if (m === null) return null;

  const depots: DepotDemande[] = [];
  const ecartees: string[] = [];

  for (const [i, brut] of m[1].split("|").entries()) {
    //  `<identifiant>@<espèce>` : tout ce qui suit l'arobase est
    //  l'indication d'affichage. Elle est facultative, et une
    //  indication abîmée ne fait pas tomber le dépôt — c'est une
    //  image, pas une donnée de jeu.
    const [avant, apres] = brut.split("@");
    const id = avant.trim();
    const espece = apres === undefined ? null : Number.parseInt(apres.trim(), 10);
    const especeId = espece !== null && Number.isInteger(espece) && espece > 0 ? espece : null;
    if (depots.length >= DEPOTS_PAR_MESSAGE_MAX) {
      ecartees.push(
        `dépôt ${i + 1} : au-delà des ${DEPOTS_PAR_MESSAGE_MAX} d'un message`,
      );
      continue;
    }
    if (!UUID.test(id)) {
      ecartees.push(`dépôt ${i + 1} : « ${brut} » n'est pas un identifiant`);
      continue;
    }
    //  LE MÊME DEUX FOIS EST ÉCARTÉ ICI, avec son rang. La base le
    //  refuserait par `DEJA_EN_PENSION` au second appel, mais elle
    //  dirait « il est déjà en pension » à un joueur qui vient de le
    //  déposer à l'instant — une phrase juste et incompréhensible.
    if (depots.some((d) => d.pokemonId.toLowerCase() === id.toLowerCase())) {
      ecartees.push(`dépôt ${i + 1} : « ${id} » est déjà dans ce message`);
      continue;
    }
    depots.push({ rang: depots.length + 1, pokemonId: id, especeId });
  }

  return { depots, ecartees };
}
