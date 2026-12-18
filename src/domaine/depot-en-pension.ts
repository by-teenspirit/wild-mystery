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
//  ── CE QUE LE MARQUEUR PORTE ────────────────────────────────────────
//
//      [[WM-PENSION:3f2a…-…@25:17:f:Pika|8c71…-…@132]]
//
//  Des dépôts séparés par `|`. Chacun porte un identifiant de Pokémon
//  et, après l'arobase, SA CARTE : espèce, niveau, sexe, surnom —
//  chaque morceau facultatif, chaque morceau indépendant.
//
//  ── POURQUOI LA CARTE VOYAGE AVEC LE MESSAGE ────────────────────────
//
//  Parce que celui qui lit n'a pas le droit de la demander. Un
//  visiteur qui ouvre t1028 ne peut pas interroger la base sur les
//  Pokémon d'un autre joueur, et c'est bien ainsi. Sans ces quatre
//  morceaux dans le message, l'encart ne pourrait montrer qu'un numéro
//  d'identifiant — ce que personne ne veut lire.
//
//  CE N'EST PAS UNE DEUXIÈME VÉRITÉ. La relève n'en lit rien : elle
//  appelle `confier_un_pokemon` avec l'identifiant seul, et la base
//  retrouve tout elle-même. Si un surnom change après coup, le vieux
//  message montre le vieux surnom, comme une photo — et c'est le
//  comportement voulu, pas un décalage à réparer.
//
//  ── LE SURNOM EST DU TEXTE LIBRE, DONC IL EST ENCODÉ ────────────────
//
//  `encodeURIComponent` échappe `: , @ ] %` et l'espace, donc aucun
//  surnom ne peut casser la grammaire ni fermer le marqueur. Un
//  encodage abîmé ne fait pas tomber le dépôt : le surnom devient
//  `null`, et l'encart montre l'espèce.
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

/** Les trois valeurs que la base donne (migration 0127). */
export type Sexe = "m" | "f" | "inconnu";

const SEXES: readonly string[] = ["m", "f", "inconnu"];

/** Un dépôt demandé : quel Pokémon, sa carte, et sa place. */
export type DepotDemande = {
  /** Sa place dans le marqueur, à partir de 1. */
  readonly rang: number;
  readonly pokemonId: string;
  /** Le niveau au moment du dépôt, QUAND le marqueur le porte.
   *  Comme l'espèce : une indication d'affichage, jamais relue par la
   *  base. Un niveau qui monte ensuite ne réécrit pas le message. */
  readonly niveau: number | null;
  /** `m`, `f` ou `inconnu` — les valeurs de la base (0127). */
  readonly sexe: Sexe | null;
  /** Le surnom au moment du dépôt, décodé. `null` s'il n'y en avait
   *  pas, ou si l'encodage était abîmé. */
  readonly surnom: string | null;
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

/*  ── LE MARQUEUR DE LA REPRISE (18 décembre) ─────────────────────────
 *
 *  « quand je veux reprendre mon pokémon, le message qui s'affiche
 *  n'affiche même pas mon pokémon. »
 *
 *  LA REPRISE N'A PAS DE MARQUEUR DE JEU À ELLE : le serveur retrouve
 *  le séjour par le sujet et le lecteur — « tu n'as rien en pension sur
 *  ce sujet ». Le `[[WM-ACTION:reprendre]]` suffit, et il ne porte
 *  AUCUN argument : l'analyseur des actions refuse un `reprendre:<id>`
 *  et rend `null`, donc le message n'était pas lu du tout. C'est le
 *  défaut trouvé en mesurant, pas en relisant.
 *
 *  Celui-ci est donc PUREMENT DÉCORATIF : il porte de quoi dessiner la
 *  ligne du Pokémon qu'on reprend, dans la même grammaire que le dépôt
 *  pour qu'un seul lecteur les serve tous les deux. Le serveur ne le
 *  lit jamais ; s'il disparaît, la reprise marche encore, sans image. */
const MARQUEUR_DE_REPRISE = /\[\[WM-REPRISE:([^\]]+)\]\]/;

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
/** Les Pokémon qu'on reprend, dans la grammaire du dépôt. */
export function lireLaReprise(texte: string): LectureDesDepots | null {
  return lireAvec(MARQUEUR_DE_REPRISE, texte);
}

export function lireLesDepots(texte: string): LectureDesDepots | null {
  return lireAvec(MARQUEUR_DE_DEPOT, texte);
}

function lireAvec(marqueur: RegExp, texte: string): LectureDesDepots | null {
  const m = marqueur.exec(texte);
  if (m === null) return null;

  const depots: DepotDemande[] = [];
  const ecartees: string[] = [];

  for (const [i, brut] of m[1].split("|").entries()) {
    /*  `<identifiant>@<espèce>:<niveau>:<sexe>:<surnom>` : tout ce qui
        suit l'arobase est la carte. Elle est facultative, et chaque
        morceau tombe tout seul — un surnom mal encodé ne doit pas
        emporter le niveau, et rien de tout ça ne doit emporter le
        dépôt : c'est une image, pas une donnée de jeu.

        `split("@", 2)` NE SUFFIRAIT PAS en JavaScript : la limite y
        jette la fin au lieu de la garder. Un surnom encodé ne contient
        pas d'arobase (`%40`), mais un identifiant abîmé collé à la
        main, si — et il doit être écarté comme identifiant, pas coupé
        en silence. On prend donc la PREMIÈRE arobase, et le reste tel
        quel.  */
    const coupe = brut.indexOf("@");
    const id = (coupe < 0 ? brut : brut.slice(0, coupe)).trim();
    const carte = coupe < 0 ? [] : brut.slice(coupe + 1).split(":");
    const especeId = entierPositifOuNul(carte[0]);
    const niveau = entierPositifOuNul(carte[1]);
    const sexeLu = carte[2]?.trim();
    const sexe = sexeLu !== undefined && SEXES.includes(sexeLu) ? sexeLu as Sexe : null;
    const surnom = surnomDecode(carte[3]);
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
    depots.push({
      rang: depots.length + 1,
      pokemonId: id,
      especeId,
      niveau,
      sexe,
      surnom,
    });
  }

  return { depots, ecartees };
}

/** Un morceau de carte qui doit être un entier strictement positif. */
function entierPositifOuNul(brut: string | undefined): number | null {
  if (brut === undefined) return null;
  const n = Number.parseInt(brut.trim(), 10);
  return Number.isInteger(n) && n > 0 ? n : null;
}

/** Le surnom, décodé — ou `null` si l'encodage est abîmé.
 *
 *  `decodeURIComponent` JETTE sur une séquence incomplète (« %E0 » tout
 *  seul, « % » isolé). Le laisser passer ferait tomber la lecture du
 *  marqueur entière, et avec elle un dépôt parfaitement valide, pour un
 *  surnom. */
function surnomDecode(brut: string | undefined): string | null {
  if (brut === undefined) return null;
  try {
    const propre = decodeURIComponent(brut).trim();
    return propre === "" ? null : propre;
  } catch {
    return null;
  }
}
