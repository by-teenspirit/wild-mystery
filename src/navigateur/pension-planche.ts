// ════════════════════════════════════════════════════════════════════
//  src/navigateur/pension-planche.ts
//
//  Ce qu'il faut DÉCIDER pour la planche de la pension — sans DOM,
//  sans réseau, sans horloge.
//
//  « Il faudrait pouvoir mettre les pokémons que l'on veut en pension,
//  que ça vienne de l'équipe ou des boîtes. […] Du coup, pas de
//  formulaire. Et quand on a mis un pokémon en pension, avoir un
//  bouton pour le faire sortir. » — 14 décembre.
//
//  ── CE QUE LE FORMULAIRE DEMANDAIT ──────────────────────────────────
//
//  « Remplacez 1 par la case de votre équipe, de 1 à 6, où se trouve
//  le Pokémon que vous déposez. » Un numéro à ne pas se tromper, et
//  une règle de jeu née d'une limite d'écriture : une case de boîte
//  n'a pas de numéro d'équipe, donc les boîtes étaient exclues.
//
//  La planche désigne un POKÉMON. La limite tombe avec le formulaire,
//  et la `0120` lève le refus côté base.
//
//  ── LE JOUEUR CLIQUE, NOTRE JAVASCRIPT ÉCRIT, LE JOUEUR ENVOIE ──────
//
//  C'est la règle du projet, et elle ne bouge pas : aucun robot ne
//  poste à la place de personne. Le clic ouvre la page de réponse avec
//  un fragment ; là-bas, le fragment devient le texte du message, et
//  c'est le joueur qui appuie sur Envoyer.
//
//  LE FRAGMENT PORTE UN IDENTIFIANT, pas un indice de liste : une
//  liste peut changer entre l'affichage et l'envoi — un autre onglet,
//  un combat qui commence —, et le troisième de la liste ne serait
//  plus le même Pokémon.
// ════════════════════════════════════════════════════════════════════

import type { Sexe } from "../domaine/depot-en-pension.ts";
import { marqueurDEclosion } from "../domaine/oeuf.ts";

/** Un Pokémon qu'on peut confier, tel que `ma_pension` le rend. */
export type PokemonAConfier = {
  readonly id: string;
  readonly especeId: number;
  readonly surnom: string | null;
  readonly niveau: number;
  /** `m`, `f` ou `inconnu` — ce que la base rend depuis la 0127.
   *
   *  LA VALEUR N'EST PAS TRADUITE ICI. « iel » quand on ne sait pas,
   *  c'est une décision d'affichage, et elle se prend là où on écrit —
   *  pas dans la lecture. */
  readonly sexe: Sexe | null;
  readonly ou: "equipe" | "boite";
  /** Le numéro de boîte, ou `0` pour l'équipe. */
  readonly boite: number;
  readonly place: number | null;
  /** Pourquoi il ne peut pas partir, ou `null`.
   *
   *  CE QUI NE PEUT PAS PARTIR EST QUAND MÊME DANS LA LISTE. Un
   *  Pokémon qui disparaît fait chercher ; un Pokémon grisé qui dit
   *  « il est au combat » répond tout de suite. */
  readonly empeche: string | null;
};

/** Un séjour en cours. */
export type SejourEnCours = {
  readonly pensionId: string;
  readonly pokemonId: string;
  readonly especeId: number;
  readonly surnom: string | null;
  readonly niveau: number;
  readonly tarif: number;
  readonly publique: boolean;
  readonly gerant: string | null;
  /** Faux tant que le gérant n'a pas pris le dépôt : l'horloge n'a pas
   *  démarré, et `rendre_pension` refuse. */
  readonly accepte: boolean;
  readonly jours: number;
  readonly niveaux: number;
  /** Ce sujet peut-il le rendre ? On reprend son Pokémon là où on l'a
   *  laissé. */
  readonly reprenableIci: boolean;
};

export type MaPension = {
  readonly aConfier: readonly PokemonAConfier[];
  readonly sejours: readonly SejourEnCours[];
  readonly joursParNiveau: number | null;
  readonly tarif: number | null;
  /** Le plafond des NIVEAUX d'un séjour — dix. */
  readonly plafond: number | null;
  /** Le plafond du NOMBRE de dépôts, toutes pensions confondues — deux.
   *
   *  DEUX PLAFONDS, DEUX NOMS. `plafond` était déjà pris par celui des
   *  niveaux quand celui-ci a eu besoin de sortir de la base, le 17
   *  décembre. Les confondre ouvrirait la pension à dix Pokémon ou
   *  plafonnerait les séjours à deux niveaux — deux pannes qui
   *  passeraient inaperçues un moment. */
  readonly depotsMax: number | null;
};

const VIDE: MaPension = {
  aConfier: [],
  sejours: [],
  joursParNiveau: null,
  tarif: null,
  plafond: null,
  depotsMax: null,
};

function texteOuNul(x: unknown): string | null {
  return typeof x === "string" && x.trim() !== "" ? x : null;
}

function entier(x: unknown, defaut = 0): number {
  return typeof x === "number" && Number.isFinite(x) ? Math.trunc(x) : defaut;
}

/** Lit la réponse de `ma_pension`, champ par champ.
 *
 *  ON RECONSTRUIT PLUTÔT QU'ON NE CASTE, comme `lireMonSujet` : une
 *  réponse d'une base pas encore migrée n'a pas toutes les clefs, et
 *  un `as` laisserait passer des `undefined` jusque dans l'écran. */
export function lireMaPension(brut: unknown): MaPension {
  if (brut === null || typeof brut !== "object") return VIDE;
  const o = brut as Record<string, unknown>;

  const aConfier: PokemonAConfier[] = [];
  if (Array.isArray(o.aConfier)) {
    for (const x of o.aConfier) {
      if (x === null || typeof x !== "object") continue;
      const p = x as Record<string, unknown>;
      const id = texteOuNul(p.id);
      const ou = p.ou === "equipe" || p.ou === "boite" ? p.ou : null;
      //  SANS IDENTIFIANT NI EMPLACEMENT, on ne peut rien en faire :
      //  ni l'écrire dans un marqueur, ni le ranger sous un titre.
      if (id === null || ou === null) continue;
      aConfier.push({
        id,
        especeId: entier(p.especeId),
        surnom: texteOuNul(p.surnom),
        niveau: entier(p.niveau),
        sexe: sexeOuNul(p.sexe),
        ou,
        boite: entier(p.boite),
        place: typeof p.place === "number" ? Math.trunc(p.place) : null,
        empeche: texteOuNul(p.empeche),
      });
    }
  }

  const sejours: SejourEnCours[] = [];
  if (Array.isArray(o.sejours)) {
    for (const x of o.sejours) {
      if (x === null || typeof x !== "object") continue;
      const s = x as Record<string, unknown>;
      const pensionId = texteOuNul(s.pensionId);
      if (pensionId === null) continue;
      sejours.push({
        pensionId,
        pokemonId: texteOuNul(s.pokemonId) ?? "",
        especeId: entier(s.especeId),
        surnom: texteOuNul(s.surnom),
        niveau: entier(s.niveau),
        tarif: entier(s.tarif),
        publique: s.publique === true,
        gerant: texteOuNul(s.gerant),
        accepte: s.accepte === true,
        jours: entier(s.jours),
        niveaux: entier(s.niveaux),
        reprenableIci: s.reprenableIci === true,
      });
    }
  }

  return {
    aConfier,
    sejours,
    joursParNiveau: typeof o.joursParNiveau === "number" ? o.joursParNiveau : null,
    tarif: typeof o.tarif === "number" ? o.tarif : null,
    plafond: typeof o.plafond === "number" ? o.plafond : null,
    //  ABSENT D'UNE BASE PAS ENCORE MIGRÉE, et c'est pour ça que
    //  `placesRestantes` rend `null` plutôt que zéro dans ce cas : une
    //  planche qui bloquerait tout parce qu'une clef manque serait pire
    //  qu'une planche qui laisse la base refuser.
    depotsMax: typeof o.depotsMax === "number" ? o.depotsMax : null,
  };
}

/** Un groupe de la planche : l'équipe, ou une boîte. */
export type GroupeAConfier = {
  readonly titre: string;
  readonly ou: "equipe" | "boite";
  readonly boite: number;
  readonly pokemon: readonly PokemonAConfier[];
};

/** Range les Pokémon sous leur titre : l'équipe d'abord, puis les
 *  boîtes dans l'ordre.
 *
 *  UNE BOÎTE VIDE N'A PAS DE TITRE. Quinze titres dont treize vides,
 *  c'est la page qu'on vient de refuser pour les onglets du carnet.
 *
 *  L'ORDRE EST CELUI DU CARNET — équipe, puis boîte 1, 2, 3… Un joueur
 *  ne doit pas apprendre deux rangements pour les mêmes Pokémon. */
export function groupesAConfier(
  liste: readonly PokemonAConfier[],
): GroupeAConfier[] {
  const equipe = liste.filter((p) => p.ou === "equipe");
  const groupes: GroupeAConfier[] = [];
  if (equipe.length > 0) {
    groupes.push({ titre: "Ton équipe", ou: "equipe", boite: 0, pokemon: equipe });
  }
  const parBoite = new Map<number, PokemonAConfier[]>();
  for (const p of liste) {
    if (p.ou !== "boite") continue;
    const deja = parBoite.get(p.boite);
    if (deja === undefined) parBoite.set(p.boite, [p]);
    else deja.push(p);
  }
  for (const no of [...parBoite.keys()].sort((a, b) => a - b)) {
    groupes.push({
      titre: `Boîte ${no}`,
      ou: "boite",
      boite: no,
      pokemon: parBoite.get(no) ?? [],
    });
  }
  return groupes;
}

/*  ── LES FRAGMENTS ────────────────────────────────────────────────

    Le clic n'écrit pas : il emmène sur la page de réponse avec un
    fragment, et c'est là-bas que le texte se pose. Même mécanique que
    la planche des fossiles depuis le 8 décembre.

    DEUX NOMS DIFFÉRENTS pour les deux gestes : un fragment de reprise
    qui tomberait dans le lecteur de dépôt écrirait le mauvais
    marqueur, et le joueur l'enverrait sans comprendre. */

const CONFIER = "wm-confier=";
const REPRENDRE = "wm-reprendre=";

/** Ce que les identifiants ont le droit de contenir.
 *
 *  CE SONT DES UUID, et rien d'autre n'a à traverser un fragment pour
 *  finir dans un message. Un identifiant qui ne ressemble pas à un
 *  UUID est refusé plutôt que recopié — c'est la même prudence que
 *  `marqueurs.ts` applique aux codes. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/*  ── PLUSIEURS DÉPÔTS DANS UN FRAGMENT (17 décembre) ──────────────

    « Comme les fossiles, on peut en déposer plusieurs. » Le panier du
    laboratoire emmène son contenu entier sur la page de réponse depuis
    le 8 décembre ; le dépôt fait pareil.

    LA VIRGULE, ET PAS LA BARRE. `|` traverse un fragment, mais les
    navigateurs ne sont pas d'accord sur son encodage dans la barre
    d'adresse, et un fragment recopié à la main par un joueur doit
    rester lisible. Le marqueur du message, lui, garde `|` : il n'est
    jamais dans une adresse.

    UN SEUL IDENTIFIANT GARDE LA MÊME FORME QU'AVANT, donc un lien déjà
    ouvert dans un onglet continue de marcher. */
const SEPARE = ",";

export function fragmentDeConfier(pokemonId: string): string {
  return `#${CONFIER}${pokemonId}`;
}

/** Le fragment de plusieurs dépôts, dans l'ordre choisi. */
export function fragmentDesConfies(pokemonIds: readonly string[]): string {
  return `#${CONFIER}${pokemonIds.join(SEPARE)}`;
}

export function fragmentDeReprendre(pensionId: string): string {
  return `#${REPRENDRE}${pensionId}`;
}

/*  ── DEUX DEMANDES DANS UN SEUL FRAGMENT (22 décembre 2026) ─────────

    « est-ce que tu peux faire en sorte qu'en un seul message je puisse
    reprendre un pokémon et en déposer un autre si je veux ? »

    Le fragment portait UNE clé, et `lire` exigeait qu'il COMMENCE par
    elle. Il en porte maintenant autant qu'on veut, séparées par `&`,
    comme une chaîne de requête — parce que c'est ce que c'est.

    UN FRAGMENT À UNE SEULE CLÉ GARDE LA MÊME FORME, donc un lien déjà
    ouvert dans un onglet continue de marcher. C'est la même précaution
    qu'à l'arrivée de la virgule, le 18.

    `&` ET PAS `,` : la virgule sépare déjà les identifiants à
    l'intérieur d'une clé. Deux niveaux, deux séparateurs. */
const ENTRE_CLES = "&";

/*  LA TROISIÈME CLÉ, pour l'éclosion. Même forme que les deux autres,
    donc `lire` et `fragmentDeLaDemande` n'ont rien appris de neuf : la
    grammaire du 22 décembre au matin était faite pour ça. */
const ECLORE = "wm-eclore=";

function lire(hash: string, prefixe: string): string | null {
  for (const part of parts(hash)) {
    if (!part.startsWith(prefixe)) continue;
    const id = decodeURIComponent(part.slice(prefixe.length));
    return UUID.test(id) ? id : null;
  }
  return null;
}

function parts(hash: string): readonly string[] {
  const brut = hash.startsWith("#") ? hash.slice(1) : hash;
  return brut.split(ENTRE_CLES);
}

/** Le fragment d'une demande qui reprend, qui dépose, ou les deux.
 *
 *  LA REPRISE EN PREMIER, comme la relève la traite : elle libère la
 *  place que le dépôt vient prendre. L'ordre du fragment n'a aucune
 *  portée côté serveur — c'est `executerSur` qui décide —, mais le
 *  joueur lit son propre message, et « je reprends puis je dépose »
 *  se lit mieux que l'inverse. */
export function fragmentDeLaDemande(
  d: {
    readonly reprendre?: string | null;
    readonly confier?: readonly string[];
    /** L'œuf à faire éclore (22 décembre 2026).
     *
     *  « je veux pouvoir reprendre ou déposer un pokémon dans le même
     *  sujet, et même faire éclore un oeuf si je veux. »
     *
     *  UN SEUL, comme le marqueur : la règle des sept jours n'en
     *  autorise qu'un par semaine. */
    readonly eclore?: string | null;
  },
): string {
  const cles: string[] = [];
  if (d.reprendre !== null && d.reprendre !== undefined && d.reprendre !== "") {
    cles.push(`${REPRENDRE}${d.reprendre}`);
  }
  if (d.confier !== undefined && d.confier.length > 0) {
    cles.push(`${CONFIER}${d.confier.join(SEPARE)}`);
  }
  if (d.eclore !== null && d.eclore !== undefined && d.eclore !== "") {
    cles.push(`${ECLORE}${d.eclore}`);
  }
  return cles.length === 0 ? "" : `#${cles.join(ENTRE_CLES)}`;
}

/** L'œuf qu'un fragment demande de faire éclore, ou `null`. */
export function lireLEclosion(hash: string): string | null {
  return lire(hash, ECLORE);
}

/** Le fragment d'une demande d'éclosion seule. */
export function fragmentDEclore(oeufId: string): string {
  return `#${ECLORE}${oeufId}`;
}

/** Les identifiants d'un fragment de dépôt, dans l'ordre.
 *
 *  LISTE VIDE PLUTÔT QUE `null` quand rien ne va : l'appelant boucle
 *  dessus, et un `null` l'obligerait à distinguer deux riens.
 *
 *  UN SEUL ABÎMÉ N'EMPORTE PAS LES AUTRES — même règle que le marqueur
 *  du message, pour la même raison : un joueur qui en dépose deux doit
 *  obtenir celui qui se lit. */
export function lireLesConfies(hash: string): readonly string[] {
  //  LA CLÉ N'EST PLUS FORCÉMENT LA PREMIÈRE : un fragment peut porter
  //  la reprise avant elle. On la cherche au lieu de la supposer en
  //  tête — c'est le même changement que dans `lire`.
  const cle = parts(hash).map((x) => decodeURIComponent(x))
    .find((x) => x.startsWith(CONFIER));
  if (cle === undefined) return [];
  const vus: string[] = [];
  for (const un of cle.slice(CONFIER.length).split(SEPARE)) {
    const id = un.trim();
    if (!UUID.test(id)) continue;
    if (vus.some((x) => x.toLowerCase() === id.toLowerCase())) continue;
    vus.push(id);
  }
  return vus;
}

export function lireLeReprendre(hash: string): string | null {
  return lire(hash, REPRENDRE);
}

/*  ── LES DEUX MESSAGES ────────────────────────────────────────────

    LA PREMIÈRE LIGNE EST CELLE DU SUJET, mot pour mot : « Lien vers la
    carte dresseur : réponse ici. » Elle était dans la codebox que la
    planche remplace, et c'est le staff qui la lit — la retirer, c'est
    retirer une information à quelqu'un.

    LE MARQUEUR PORTE L'IDENTIFIANT. `confier_un_pokemon` sait le lire
    depuis la 0108 ; c'est le formulaire qui n'avait jamais su
    l'écrire. */

/*  ── `LIGNE_DU_LIEN` A ÉTÉ RETIRÉE LE 18 DÉCEMBRE ───────────────────

    « Lien vers la carte dresseur : réponse ici. » Elle venait du temps
    où le staff validait les dépôts à la main et avait besoin du lien
    pour vérifier. La relève lit la base, pas la carte.

    LE DÉPÔT S'EN EST DÉBARRASSÉ LE MATIN, LA REPRISE PAS. Elle est
    restée dans `messageDeReprendre`, et la joueuse l'a lue dans son
    éditeur en cliquant sur « Reprendre » — une phrase sans objet
    au-dessus d'un marqueur. Une ligne morte retirée à moitié est une
    ligne morte qui ressort par l'autre porte.  */

//  `messageDeConfier` A ÉTÉ RETIRÉE LE 17 DÉCEMBRE, et pas laissée
//  « au cas où » : plus rien ne l'écrivait, et une fonction qui écrit
//  un message que personne ne poste est exactement ce qu'on a retiré du
//  laboratoire le 16. Le marqueur qu'elle produisait,
//  `[[WM-ACTION:confier:…]]`, continue d'être LU — des messages en
//  portent, et un message posté ne se réécrit pas.
//
//  `lireLeConfier` est partie avec elle : `lireLesConfies` lit la même
//  chose et davantage.

/*  ── CE QUE LE MESSAGE DE DÉPÔT DIT, DEPUIS LE 17 DÉCEMBRE ────────

    « Quand je clique sur le pokémon, ça me génère un message où je
    dois donner le lien de ma carte dresseur. J'aimerai que ce soit :
    Je souhaite déposer tel pokémon. »

    LA LIGNE DU LIEN S'EN VA. Elle venait de la codebox que la planche
    a remplacée, et son commentaire ci-dessus dit « c'est le staff qui
    la lit ». Mais elle n'a jamais porté de lien : elle dit « réponse
    ici », et c'était au joueur de la remplir. Ce que le staff lisait,
    c'était une consigne vide. La card en dessous dit désormais DE QUEL
    Pokémon il s'agit, ce que le lien d'une carte dresseur ne disait
    pas.

    LA FORME EST CELLE DU PANIER DE FOSSILES, et c'est voulu : « Je
    souhaite ramener Ptéra à la vie » au singulier, une liste chiffrée
    au-delà. Le staff lit déjà cette forme-là cent fois.

    LE MARQUEUR RESTE EN DERNIER, après une ligne vide : c'est la place
    qu'il a dans le panier, et un joueur qui écrit sous le texte ne
    doit pas se retrouver à écrire entre la phrase et le bloc. */

/*  ── L'ÉCHAPPEMENT A DÉMÉNAGÉ, IL N'A PAS DISPARU ───────────────────

    `echapper` vivait ici du temps où la planche écrivait des cards en
    HTML dans l'éditeur. Depuis le 18 décembre le message est du TEXTE,
    et la carte se dessine à l'affichage par `module-depot.ts`, qui pose
    le surnom avec `textContent` — c'est-à-dire sans jamais l'analyser
    comme du balisage.

    LE DANGER N'A PAS BOUGÉ pour autant : un surnom est écrit par un
    joueur, et il peut porter `<img src=x onerror=…>`. Ce qui a bougé,
    c'est l'endroit où on s'en protège, et le harnais le mesure là-bas
    (« UN SURNOM N'INJECTE PAS DE BALISE »).  */

/** Ce qu'il faut pour écrire un dépôt : sa carte, et rien d'autre. */
export type PokemonADeposer = {
  readonly id: string;
  readonly especeId: number;
  readonly surnom: string | null;
  readonly niveau: number;
  /** `null` quand la base ne l'a pas dit — avant la 0127, ou pour une
   *  espèce asexuée. L'encart écrit « iel » dans ce cas. */
  readonly sexe?: Sexe | null;
};

/** Le marqueur du message, celui que la relève relira.
 *
 *  `|` ICI ET VIRGULE DANS LE FRAGMENT : le marqueur ne voyage pas
 *  dans une adresse, donc il garde la barre du panier de fossiles. La
 *  grammaire se lit dans `src/domaine/depot-en-pension.ts`, et elle
 *  n'est écrite qu'ici. */
export function marqueurDesDepots(
  depots: readonly {
    readonly id: string;
    readonly especeId: number;
    readonly niveau?: number;
    readonly sexe?: Sexe | null;
    readonly surnom?: string | null;
  }[],
): string {
  /*  ── `<identifiant>@<espèce>:<niveau>:<sexe>:<surnom>` ────────────

      TOUT CE QUI SUIT L'AROBASE EST UNE IMAGE. Ça sert à dessiner la
      carte de l'encart chez quelqu'un qui n'a pas le droit de lire la
      boîte de l'auteur — un visiteur ne peut pas interroger la base
      sur les Pokémon d'un autre. La relève n'en lit rien : elle appelle
      `confier_un_pokemon` avec l'identifiant seul, et la base retrouve
      tout elle-même. Si les deux divergeaient, la base a raison.

      LES QUATRE PLACES SONT TOUJOURS ÉCRITES quand il y a une carte,
      même vides, pour que les rangs restent alignés : sans ça, un
      Pokémon sans surnom décalerait le sexe à la place du surnom.  */
  const dits = depots.map((d) => {
    if (!Number.isInteger(d.especeId) || d.especeId <= 0) return d.id;
    const niveau = Number.isInteger(d.niveau) && (d.niveau ?? 0) > 0 ? String(d.niveau) : "";
    //  LE SURNOM EST DU TEXTE LIBRE, donc il est encodé : `: , @ ] %`
    //  et l'espace y passent, et aucun surnom ne peut casser la
    //  grammaire ni fermer le marqueur.
    const surnom = encodeURIComponent(d.surnom?.trim() ?? "");
    return `${d.id}@${d.especeId}:${niveau}:${d.sexe ?? ""}:${surnom}`;
  });
  return `[[WM-PENSION:${dits.join("|")}]]`;
}

/** Le marqueur décoratif de la reprise : même corps, autre nom.
 *
 *  Il ne porte AUCUNE instruction — `[[WM-ACTION:reprendre]]` le fait,
 *  et lui seul. Celui-ci dit de quoi dessiner la ligne, pour que le
 *  message de reprise montre le Pokémon comme celui du dépôt. */
export function marqueurDeLaReprise(
  repris: readonly {
    readonly id: string;
    readonly especeId: number;
    readonly niveau?: number;
    readonly sexe?: Sexe | null;
    readonly surnom?: string | null;
  }[],
): string {
  return marqueurDesDepots(repris).replace("WM-PENSION:", "WM-REPRISE:");
}

/** Le message entier : la phrase, la liste, puis le marqueur.
 *
 *  ── DU TEXTE, ET RIEN QUE DU TEXTE (18 décembre) ────────────────────
 *
 *  Première version : chaque Pokémon avait sa card en HTML, écrite
 *  dans l'éditeur. Deux défauts, vus dès le premier vrai dépôt.
 *
 *  LE HTML S'AFFICHE EN CLAIR PENDANT QU'ON ÉCRIT. « Pourquoi est-ce
 *  que j'ai autant de choses quand je veux rajouter un pokémon en
 *  pension ? » — et c'était trois lignes de balises sous deux lignes
 *  de texte.
 *
 *  ET LA LISTE DISAIT DÉJÀ TOUT. « Absol, niveau 20 » dans la liste,
 *  « Absol / Niveau 20 » dans la card : la même chose deux fois.
 *
 *  L'ENCART N'EST PAS PERDU POUR AUTANT, il change de place : le
 *  message porte le marqueur, et `module-depot.ts` dessine l'encart à
 *  l'affichage — exactement ce que `module-commandes.ts` fait du
 *  panier depuis le 11 décembre. Le message reste lisible dans
 *  l'éditeur, et joli dans le sujet. */
export function messageDesDepots(
  depots: readonly PokemonADeposer[],
  nomDe: (p: PokemonADeposer) => string,
): string {
  if (depots.length === 0) return "";
  const marqueur = marqueurDesDepots(depots);

  if (depots.length === 1) {
    return `Je souhaite déposer ${nomDe(depots[0])} en pension.\n\n${marqueur}`;
  }
  return [
    `Je souhaite déposer ${depots.length} pokémons en pension :`,
    ...depots.map((p) => `— ${nomDe(p)}, niveau ${p.niveau}.`),
    "",
    marqueur,
  ].join("\n");
}

/** Le message d'une demande qui reprend, qui dépose, ou les deux.
 *
 *  ── UN SEUL MESSAGE POUR DEUX GESTES (22 décembre 2026) ─────────────
 *
 *  « est-ce que tu peux faire en sorte qu'en un seul message je puisse
 *  reprendre un pokémon et en déposer un autre si je veux ? »
 *
 *  LA RELÈVE SAVAIT DÉJÀ LE LIRE. Elle parcourt les actions, puis les
 *  dépôts : un message qui porte les deux subit les deux, et dans le
 *  bon ordre — la reprise libère la place que le dépôt vient prendre.
 *  Mesuré le 22 décembre, pas supposé : trois essais dans
 *  `lire-les-nouveaux-messages.test.ts`.
 *
 *  Ce qui manquait, c'était de quoi l'ÉCRIRE.
 *
 *  LES DEUX GESTES SONT INDÉPENDANTS : si la reprise est refusée, le
 *  dépôt part quand même. Le message dit donc deux phrases, et pas une
 *  seule qui les lierait. */
export function messageDeLaDemande(
  d: {
    readonly reprise?: { readonly pensionId: string; readonly nom: string } | null;
    readonly repris?: {
      readonly especeId: number;
      readonly niveau?: number;
      readonly sexe?: Sexe | null;
      readonly surnom?: string | null;
    } | null;
    readonly depots?: readonly PokemonADeposer[];
    /** L'œuf à faire éclore, et comment l'appeler dans la phrase :
     *  « mon œuf trouvé à la Plage de Grain de Sel », que la planche
     *  compose, parce qu'un œuf n'a pas de nom. */
    readonly eclore?: { readonly oeufId: string; readonly nom: string } | null;
  },
  nomDe: (p: PokemonADeposer) => string,
): string {
  const morceaux: string[] = [];

  if (d.reprise !== null && d.reprise !== undefined) {
    morceaux.push(
      messageDeReprendre(d.reprise.pensionId, d.reprise.nom, d.repris ?? null),
    );
  }
  const depots = d.depots ?? [];
  if (depots.length > 0) morceaux.push(messageDesDepots(depots, nomDe));

  /*  L'ÉCLOSION EN DERNIER, comme la relève la traite : elle pose un
      Pokémon dans l'équipe ou la boîte, et un dépôt fait dans le même
      message libère justement la place. Reprise → dépôt → éclosion est
      l'ordre où chaque geste prépare le suivant. */
  if (d.eclore !== null && d.eclore !== undefined) {
    morceaux.push(messageDEclosion(d.eclore.oeufId, d.eclore.nom));
  }

  //  UNE LIGNE VIDE ENTRE LES DEUX, parce que Forumactif sépare les
  //  lignes par des `<br>` et que deux demandes collées se liraient
  //  comme une seule phrase coupée.
  return morceaux.join("\n\n");
}

/** La demande d'éclosion seule : la phrase, puis le marqueur. */
export function messageDEclosion(oeufId: string, nom: string): string {
  return [`Je souhaite faire éclore ${nom}.`, "", marqueurDEclosion(oeufId)].join("\n");
}

/** Ce qu'il reste de places, toutes pensions confondues.
 *
 *  `null` QUAND LA BASE NE L'A PAS DIT : une base pas encore migrée ne
 *  rend pas `depotsMax`, et dans ce cas la planche ne doit ni bloquer
 *  (elle empêcherait un dépôt légitime) ni inventer un plafond. Elle
 *  laisse faire, et c'est la base qui refusera — avec sa phrase. */
export function placesRestantes(p: MaPension): number | null {
  if (p.depotsMax === null) return null;
  return Math.max(0, p.depotsMax - p.sejours.length);
}

/** La phrase à afficher quand il n'y a plus de place, ou `null`.
 *
 *  « Si y'en a 2, il faut faire un message pour dire qu'il y a déjà 2
 *  pokémons en pension et qu'il faut en retirer au moins 1 pour en
 *  mettre un autre » — 17 décembre.
 *
 *  ELLE SE DIT ICI ET LÀ-BAS. Le Maître du Jeu a déjà la sienne depuis
 *  le 3 décembre — « tu as déjà deux Pokémon en pension ; reprends-en
 *  un d'abord » — et elle reste : elle répond à un message déjà posté,
 *  par exemple écrit à la main. Celle-ci évite d'avoir à le poster
 *  pour l'apprendre, et c'est cinq minutes d'attente en moins. */
export function phraseDesPlaces(p: MaPension): string | null {
  const reste = placesRestantes(p);
  if (reste === null || reste > 0) return null;
  const n = p.sejours.length;
  return `Tu as déjà ${n} Pokémon en pension, c'est le maximum. ` +
    `Reprends-en au moins un pour en déposer un autre.`;
}

export function messageDeReprendre(
  pensionId: string,
  nom: string,
  /** De quoi dessiner la ligne. `null` quand on ne sait pas : le
   *  message part sans image, et la reprise marche quand même. */
  repris: {
    readonly especeId: number;
    readonly niveau?: number;
    readonly sexe?: Sexe | null;
    readonly surnom?: string | null;
  } | null = null,
): string {
  /*  ── LA LIGNE DE LA CARTE DRESSEUR EST PARTIE (18 décembre) ──────

      « Lien vers la carte dresseur : réponse ici. » venait du temps où
      le staff passait à la main et avait besoin du lien pour vérifier.
      La relève lit la base, pas la carte : la ligne ne servait plus
      qu'à faire poster une phrase incompréhensible.

      Le message de dépôt s'en est débarrassé le matin même ; j'avais
      laissé celui-ci derrière, et c'est ce que la joueuse a vu dans son
      éditeur en cliquant sur « Reprendre ».

      MÊME FORME QUE LE DÉPÔT : une phrase qui dit ce qu'on demande, le
      nom du Pokémon dedans, et le marqueur en dessous.  */
  /*  ── LE MARQUEUR NE PORTE PLUS D'IDENTIFIANT (18 décembre) ───────

      `[[WM-ACTION:reprendre:<uuid>]]` ÉTAIT REFUSÉ PAR L'ANALYSEUR.
      `actionDe` n'accepte « reprendre » que nu : avec un argument elle
      rend `null`, et un message sans action n'est pas traité du tout.
      La reprise ne pouvait donc PAS fonctionner, et personne ne l'avait
      vu parce qu'il n'y a rien à voir — pas d'erreur, pas de refus, le
      Maître du Jeu ne passe simplement jamais.

      Mesuré, pas relu : `actionDe` sur le message que le bouton écrit
      rend `null`.

      L'IDENTIFIANT NE MANQUE À PERSONNE : le serveur retrouve le séjour
      par le sujet et le lecteur. Il reste dans le marqueur décoratif,
      qui sert à dessiner.  */
  const marqueur = repris === null
    ? ""
    : `\n${marqueurDeLaReprise([{ id: pensionId, ...repris }])}`;
  return `Je souhaite reprendre ${nom}.\n\n[[WM-ACTION:reprendre]]${marqueur}`;
}

/*  ── `etatDuSejour` A ÉTÉ RETIRÉ LE 18 DÉCEMBRE ─────────────────────

    Il écrivait la phrase des cartes de reprise : « 23 jours · 2 niveaux
    gagnés. » Ces cartes n'existent plus — les boutons sont remontés sur
    les lignes du tableau des pensionnaires, qui disent la même chose
    avec leur compteur et leur barre.

    IL NE RESTAIT PLUS QUE SES PROPRES ESSAIS POUR L'APPELER. Une
    fonction qui n'est vivante que par ses tests est du code mort avec
    un alibi, et on en a déjà enterré deux ici (`messageDeConfier`,
    `lireLeConfier`). La phrase vit maintenant dans
    `compteurDuSejour` et `prochainEnClair`, dans `pension.ts`.  */

/** Les jours que la pension fait payer, à ce stade du séjour.
 *
 *  ── TROIS RÈGLES, ET ELLES VIENNENT D'ELLE ──────────────────────────
 *
 *  18 décembre, « la valeur sera 100 par jour ». Ce qui a été tranché
 *  en même temps, parce que « par jour » ne suffisait pas à décider :
 *
 *  · AVANT LE PREMIER NIVEAU, RIEN N'EST DÛ. Un séjour de trois jours
 *    qui n'a rien donné ne se paie pas — c'est la règle de l'annexe V1
 *    que `rendre_pension` tient depuis la 0065, et elle ne change pas :
 *    « régler la somme demandée » vient APRÈS « lorsque les niveaux
 *    sont atteints ».
 *  · LE COMPTEUR S'ARRÊTE AU PLAFOND. Dix niveaux chez Aulne, c'est
 *    cent jours ; au-delà le Pokémon ne gagne plus rien, donc il ne
 *    coûte plus rien. Sans ça un séjour oublié six mois se chiffrerait
 *    en dizaines de milliers.
 *  · LE TARIF EST CELUI DE CETTE PENSION-LÀ. Aulne est à 100 ; un
 *    gérant joueur garde le sien, libre.
 *
 *  LE PLAFOND EN JOURS SE DÉDUIT, il ne s'écrit pas : `plafond` niveaux
 *  à `joursParNiveau` jours pièce. Le poser en dur ferait un second
 *  nombre à tenir d'accord avec les deux autres. */
export function joursFactures(
  s: SejourEnCours,
  joursParNiveau: number | null,
  plafond: number | null,
): number {
  if (!s.accepte || s.niveaux === 0) return 0;
  if (joursParNiveau === null || plafond === null) return s.jours;
  if (joursParNiveau <= 0 || plafond <= 0) return s.jours;
  return Math.min(s.jours, joursParNiveau * plafond);
}

/** Ce que coûte la reprise, dit avant de cliquer.
 *
 *  LE BOUTON DIT CE QUE LA BASE FERA, sinon le joueur découvre le prix
 *  après avoir envoyé. `rendre_pension` applique les mêmes trois règles
 *  depuis la 0130. */
export function prixDeLaReprise(
  s: SejourEnCours,
  joursParNiveau: number | null = null,
  plafond: number | null = null,
): string {
  /*  LA GRATUITÉ SE DÉCIDE SUR LE NIVEAU, PAS SUR LE NOMBRE DE JOURS.

      Première version : `if (jours === 0) return "Gratuit"`. Ça
      confondait deux choses — « rien n'est dû parce qu'aucun niveau
      n'est tombé » et « le compte de jours vaut zéro ». Un essai l'a
      attrapée tout de suite : un séjour à trois niveaux dont la durée
      n'était pas renseignée s'annonçait gratuit.  */
  if (!s.accepte || s.niveaux === 0) return "Gratuit : il n'a encore rien gagné.";
  const du = s.tarif * joursFactures(s, joursParNiveau, plafond);
  return `${du.toLocaleString("fr-FR").replace(/ | /g, " ")} ₽`;
}

/*  ── LES NOMS D'ESPÈCE, LUS DU VRAI FICHIER ───────────────────────

    `data/especes.json` porte `especes` comme un OBJET — `{"1":
    "Bulbizarre", "2": "Herbizarre", …}` — et pas comme une liste de
    paires.

    JE L'AI LU DE TRAVERS, et la planche a affiché « Pokémon niv. 20 »
    au lieu de « Absol niv. 20 » sur le vrai forum. La sortie que
    j'avais sous les yeux, `["1", "Bulbizarre"]`, était celle de
    `list(dict.items())[0]` — la forme d'un dictionnaire, pas d'un
    tableau.

    CETTE LECTURE VIT DONC ICI, et plus dans `js/wild-mystery.ts` : un
    module du navigateur se mesure, un script de page non. L'essai qui
    l'accompagne ouvre le VRAI `data/especes.json` plutôt qu'un décor
    écrit à la main — un décor que j'aurais écrit aurait eu la forme
    que je croyais. */
export function nomsDEspeces(brut: unknown): Map<number, string> {
  const noms = new Map<number, string>();
  if (brut === null || typeof brut !== "object") return noms;
  const dedans = (brut as { especes?: unknown }).especes;
  if (dedans === null || dedans === undefined) return noms;

  //  LES DEUX FORMES SONT ACCEPTÉES. L'objet est celle du fichier
  //  d'aujourd'hui ; le tableau de paires est celle que je croyais, et
  //  la supporter ne coûte rien — un outil qui régénère ce fichier
  //  pourrait très bien choisir l'une ou l'autre.
  const paires: [unknown, unknown][] = Array.isArray(dedans)
    ? dedans.filter((x): x is [unknown, unknown] => Array.isArray(x) && x.length >= 2)
      .map((x) => [x[0], x[1]])
    : Object.entries(dedans as Record<string, unknown>);

  for (const [clef, nom] of paires) {
    const id = Number(clef);
    if (!Number.isInteger(id) || id <= 0) continue;
    if (typeof nom !== "string" || nom.trim() === "") continue;
    noms.set(id, nom);
  }
  return noms;
}

/** Le sexe tel que la base le rend, ou `null` pour tout le reste.
 *
 *  UNE VALEUR INATTENDUE DEVIENT `null`, elle ne devient pas « m ». Un
 *  Pokémon dont on ne sait pas dire le sexe se lit « iel » ; un Pokémon
 *  qu'on appelle « il » par défaut se lit comme une erreur. */
function sexeOuNul(brut: unknown): Sexe | null {
  return brut === "m" || brut === "f" || brut === "inconnu" ? brut : null;
}
