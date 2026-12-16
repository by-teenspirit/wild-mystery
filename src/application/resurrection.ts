// ════════════════════════════════════════════════════════════════════
//  src/application/resurrection.ts
//
//  Ce qu'on écrit au joueur quand son fossile revient à la vie — ou
//  quand il ne revient pas.
//
//  ── EN TEXTE PUR, COMME LE REÇU ET LE BILAN ─────────────────────────
//
//  Même raison qu'eux : un message du forum se relit dans dix ans, sans
//  notre CSS et sans notre JavaScript. Ce qui porte l'information est
//  la phrase, pas la mise en forme.
//
//  ── UN REFUS NOMME CE QU'IL REFUSE ──────────────────────────────────
//
//  « Analyse refusée » tout seul envoie le joueur demander pourquoi, et
//  personne ne saura lui répondre sans ouvrir la base. Le `detail` vient
//  de `rendre_fossile`, écrit pour être recopié tel quel : la base sait
//  ce qu'elle a refusé, elle le dit, et on ne le réinvente pas ici.
//
//  ── LE CODE EST ÉCRIT EN TOUTES LETTRES, DES DEUX CÔTÉS ─────────────
//
//  `CODE : WM-…`, comme le reçu et le bilan, et pour la même raison : un
//  joueur qui conteste doit pouvoir le recopier. Sur le refus aussi —
//  c'est même là qu'il sert le plus, puisque c'est la réponse qu'on vient
//  contester.
//
//  **Ce n'est PAS le marqueur technique.** Celui-là est ajouté par
//  l'adaptateur Forumactif, qui seul connaît sa forme `[[WM:…]]` ; ce
//  fichier ne connaît pas le forum. En écrire un ici en poserait un
//  second dans le même message, et l'adaptateur compte les marqueurs
//  pour retrouver son propre message après une coupure.
// ════════════════════════════════════════════════════════════════════

/*  ── LE MESSAGE NE SAIT RIEN QU'IL N'AIT REÇU ──────────────────────

    LE 4 DÉCEMBRE, CE FICHIER MENTAIT. Il portait
    `NIVEAU_A_LA_NAISSANCE = 15`, posé quand `rendre_fossile` écrivait
    bien 15 — et la `0103` du 3 décembre a mis 5 sans que la constante
    suive. Le message aurait annoncé « niveau 15 » sur un pokémon de
    niveau 5, et un message posté ne se retire pas.

    Le test de contrat l'a attrapé, mais il ne tourne que contre un
    vrai PostgreSQL : il a donc fallu monter la base pour le voir. La
    réparation n'est pas de recopier 5 à la place de 15 — c'est
    d'enlever la seconde copie. **Le niveau, le sexe, l'éclat et la
    destination viennent du verdict**, que la `0103` et la `0105`
    rendent complet exprès.

    « Il t'attend dans ta boîte » était faux de la même façon : depuis
    la `0103` il entre dans l'ÉQUIPE s'il y reste une place. */

/** Ce qu'il faut savoir pour écrire la réponse. Tout vient du verdict
 *  de `rendre_fossile`, sauf le pseudo et le nom du fossile, que la
 *  file porte. */
export type Resurrection = {
  readonly pseudo: string;
  /** Le nom de l'objet, pas son identifiant : c'est un message, pas
   *  une ligne de journal. */
  readonly fossile: string;
  readonly espece: string;
  readonly niveau: number;
  readonly sexe: "m" | "f" | "inconnu";
  readonly chromatique: boolean;
  readonly ou: "equipe" | "boite";
  /** Le numéro de la boîte, quand `ou` vaut `boite`.
   *
   *  ── « IL EST ALLÉ DANS QUELLE BOÎTE ? » (16 décembre) ───────────
   *
   *  Elle a posé la question en lisant la carte, et la réponse était :
   *  dans aucune. L'équipe pleine posait le pokémon en
   *  `emplacement = 'boite'` avec une position NULL et le `boite_no`
   *  par défaut — compté par le carnet, invisible dans sa grille,
   *  impossible à glisser. La `0124` choisit vraiment une case et met
   *  la boîte ici pour qu'on puisse la nommer.
   *
   *  FACULTATIF PARCE QUE LES VIEUX VERDICTS NE L'ONT PAS. Ceux déjà
   *  enregistrés dans `analyse_fossile.verdict` sont relus tels quels
   *  si une annonce est rejouée ; la carte doit savoir se taire. */
  readonly boite?: number;
};

/*  LE SEXE EN TOUTES LETTRES, et pas en symbole : ♂ et ♀ ne se lisent
    pas pareil d'une police à l'autre, et Forumactif en sert plusieurs.
    « Sexe inconnu » n'est PAS écrit — une espèce asexuée n'a rien à
    déclarer, et la ligne vide attirerait une question. */
const SEXE: Record<string, string> = { m: "mâle", f: "femelle" };

/*  ── UN BLOC PAR POKÉMON, ET LE MESSAGE LES ASSEMBLE ───────────────

    Callista a tranché le 9 décembre : « un message qui les annonce
    tous ensemble ». Un panier de cinq fossiles ne doit pas faire cinq
    messages à la suite dans le sujet.

    LES PHRASES NE CHANGENT PAS D'UN MOT. Ce sont celles qui sont déjà
    sur le forum ; elles sortent juste de leur message pour devenir des
    blocs qu'on empile. `redigerLaResurrection` et
    `redigerLeRefusDeFossile` continuent d'exister et rendent
    exactement ce qu'ils rendaient — ils appellent ces blocs. Une seule
    vérité, deux façons de l'encadrer. */

/** Les lignes qui annoncent UN pokémon, sans ouverture ni code. */
export function blocDeResurrection(r: Resurrection): readonly string[] {
  const traits = [SEXE[r.sexe], r.chromatique ? "CHROMATIQUE" : null]
    .filter((x) => x !== null && x !== undefined);
  return [
    `${r.fossile} → ${r.espece}, niveau ${r.niveau}` +
    (traits.length === 0 ? "." : `, ${traits.join(", ")}.`),
    r.ou === "equipe"
      ? "Il a pris une place dans ton équipe."
      : "Ton équipe était pleine : il t'attend dans ta boîte.",
  ];
}

/** Les lignes qui refusent UN fossile, sans ouverture ni code. */
export function blocDeRefus(fossile: string, detail: string): readonly string[] {
  return [
    `${fossile} : le laboratoire n'a pas pu l'analyser.`,
    detail,
    //  ON LE DIT, parce que c'est la première question du joueur : est-ce
    //  que mon fossile est perdu ? Non — `rendre_fossile` ne consomme
    //  rien sur un refus.
    "Rien n'a été consommé. Si tu récupères ce fossile, redemande une " +
    "analyse.",
  ];
}

export function redigerLaResurrection(r: Resurrection, code: string): string {
  return [
    `${r.pseudo.toUpperCase()}, le laboratoire a terminé.`,
    "",
    ...blocDeResurrection(r).flatMap((l, i) => i === 0 ? [l, ""] : [l]),
    "",
    `CODE : ${code}`,
  ].join("\n");
}

/** Le message d'une demande entière : une ouverture, un bloc par
 *  demande dans l'ordre du panier, un code.
 *
 *  LE CODE EST CELUI DU MESSAGE, PAS DE LA DEMANDE. Les analyses d'un
 *  même message en partagent un seul depuis la `0116`, et c'est lui que
 *  l'adaptateur retrouve dans le sujet pour ne pas publier deux fois.
 *
 *  **L'ORDRE EST CELUI DES RANGS**, pas celui où la base a répondu : le
 *  joueur relit sa demande à côté de la réponse, et deux listes dans
 *  deux ordres l'obligeraient à les apparier à la main. */
export function redigerLeBilanDuLaboratoire(
  pseudo: string,
  blocs: readonly (readonly string[])[],
  code: string,
): string {
  const lignes: string[] = [`${pseudo.toUpperCase()}, le laboratoire a terminé.`];
  for (const bloc of blocs) {
    lignes.push("", ...bloc);
  }
  lignes.push("", `CODE : ${code}`);
  return lignes.join("\n");
}

/*  LE REFUS SEUL GARDE SA PHRASE D'OUVERTURE. Elle nomme le fossile
    dans la première ligne — « le laboratoire n'a pas pu analyser Vieil
    Ambre » — et c'est ce qui est déjà posté sur le forum. Dans un
    bilan à plusieurs, c'est le BLOC qui le nomme, parce que
    l'ouverture est commune. */
export function redigerLeRefusDeFossile(
  pseudo: string,
  fossile: string,
  detail: string,
  code: string,
): string {
  const [, ...reste] = blocDeRefus(fossile, detail);
  return [
    `${pseudo.toUpperCase()}, le laboratoire n'a pas pu analyser ${fossile}.`,
    "",
    ...reste.flatMap((l, i) => i === 0 ? [l, ""] : [l]),
    "",
    `CODE : ${code}`,
  ].join("\n");
}
