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

/** Un Pokémon qu'on peut confier, tel que `ma_pension` le rend. */
export type PokemonAConfier = {
  readonly id: string;
  readonly especeId: number;
  readonly surnom: string | null;
  readonly niveau: number;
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
  readonly plafond: number | null;
};

const VIDE: MaPension = {
  aConfier: [],
  sejours: [],
  joursParNiveau: null,
  tarif: null,
  plafond: null,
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

export function fragmentDeConfier(pokemonId: string): string {
  return `#${CONFIER}${pokemonId}`;
}

export function fragmentDeReprendre(pensionId: string): string {
  return `#${REPRENDRE}${pensionId}`;
}

function lire(hash: string, prefixe: string): string | null {
  const brut = hash.startsWith("#") ? hash.slice(1) : hash;
  if (!brut.startsWith(prefixe)) return null;
  const id = decodeURIComponent(brut.slice(prefixe.length));
  return UUID.test(id) ? id : null;
}

export function lireLeConfier(hash: string): string | null {
  return lire(hash, CONFIER);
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
export const LIGNE_DU_LIEN = "Lien vers la carte dresseur : réponse ici.";

export function messageDeConfier(pokemonId: string): string {
  return `${LIGNE_DU_LIEN}\n[[WM-ACTION:confier:${pokemonId}]]`;
}

export function messageDeReprendre(pensionId: string): string {
  return `${LIGNE_DU_LIEN}\n[[WM-ACTION:reprendre:${pensionId}]]`;
}

/** Ce qu'on écrit sous un séjour : son âge et ce qu'il a rapporté.
 *
 *  « Savoir depuis combien de jours il est là, combien de niveau il a
 *  gagné » — 14 décembre.
 *
 *  ZÉRO NIVEAU SE DIT AUSSI, et avec le temps qu'il reste à attendre :
 *  « 3 jours, pas encore de niveau » laisse le joueur compter
 *  lui-même ; « encore 7 jours avant le premier » répond.
 *
 *  AU PLAFOND, ON LE DIT. Dix niveaux au maximum par séjour : passé
 *  là, le temps ne rapporte plus rien et le joueur doit le savoir — ce
 *  serait autrement un Pokémon oublié dans une pension qui ne donne
 *  plus rien. */
export function etatDuSejour(
  s: SejourEnCours,
  joursParNiveau: number | null,
  plafond: number | null,
): string {
  if (!s.accepte) return "En attente que le gérant le prenne.";

  const jours = `${s.jours} jour${s.jours > 1 ? "s" : ""}`;
  if (plafond !== null && s.niveaux >= plafond) {
    return `${jours} · ${s.niveaux} niveaux, c'est le maximum d'un séjour.`;
  }
  if (s.niveaux > 0) {
    return `${jours} · ${s.niveaux} niveau${s.niveaux > 1 ? "x" : ""} gagné${
      s.niveaux > 1 ? "s" : ""
    }.`;
  }
  if (joursParNiveau !== null && joursParNiveau > 0) {
    const reste = joursParNiveau - (s.jours % joursParNiveau);
    return `${jours} · pas encore de niveau, encore ${reste} jour${reste > 1 ? "s" : ""}.`;
  }
  return `${jours} · pas encore de niveau.`;
}

/** Ce que coûte la reprise, dit avant de cliquer.
 *
 *  ON PAIE CE QU'ON A OBTENU : zéro niveau, zéro pokédollar, et
 *  `rendre_pension` le tient depuis la 0065. Le bouton doit dire la
 *  même chose que la base fera, sinon le joueur découvre le prix après
 *  avoir envoyé. */
export function prixDeLaReprise(s: SejourEnCours): string {
  if (!s.accepte || s.niveaux === 0) return "Gratuit : il n'a encore rien gagné.";
  return `${s.tarif.toLocaleString("fr-FR").replace(/ | /g, " ")} ₽`;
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
