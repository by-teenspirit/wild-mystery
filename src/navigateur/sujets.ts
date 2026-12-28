// ════════════════════════════════════════════════════════════════════
//  src/navigateur/sujets.ts
//
//  Les règles de la liste des sujets d'une zone. Que du calcul sur des
//  chaînes : le DOM est dans `adaptateurs/navigateur/module-zone.ts`.
//
//  ── UNE PASTILLE EST UN MOT QUE LES JOUEURS ÉCRIVENT DÉJÀ ───────────
//
//  La maquette `301:13` pose quatre pastilles devant le titre d'un
//  sujet : LIBRE, PV, -16, TERMINÉ. Aucune ne peut venir du template :
//  `topics_list_box` ne porte rien de tel, et Forumactif n'a pas de
//  champ « étiquette » sur un sujet.
//
//  Elles ne peuvent donc venir que du TITRE, où les joueurs les
//  écrivent déjà — « [LIBRE] La descente par le versant nord ». C'est
//  la convention de tous les forums RP, et elle a l'avantage de rester
//  lisible sans JavaScript : le crochet reste du texte.
//
//  ── CE QU'ON NE FAIT PAS ────────────────────────────────────────────
//
//  **On ne connaît pas la liste des étiquettes.** On ne la décide pas
//  non plus. Toute étiquette entre crochets devient une pastille ; les
//  quatre de la maquette reçoivent la couleur que la maquette leur
//  donne, les autres une couleur neutre. Une nouvelle étiquette
//  n'attend donc pas une modification du code pour s'afficher, elle
//  attend juste qu'on décide de sa couleur — ou pas.
//
//  **On ne touche pas aux parenthèses.** « (PV) » reste dans le titre.
//  Choisir les deux ouvrirait la porte aux titres qui commencent par
//  une incise, et « (enfin) Le retour de Nael » perdrait son premier
//  mot. Si Callista constate que les joueurs écrivent des parenthèses,
//  c'est une ligne à changer ici, et le harnais la dira.
// ════════════════════════════════════════════════════════════════════

/** L'état d'un sujet, tel que la maquette `301:13` le dessine : un rond
 *  plein, un rond vide, une croix. Et pas un de plus — la légende de la
 *  maquette en annonce trois, le gabarit de Forumactif en sert dix. */
export type EtatDeSujet = "neuf" | "lu" | "verrouille";

/**
 * L'état d'un sujet, lu dans l'adresse de son icône de dossier.
 *
 * ── POURQUOI PAS EN CSS ─────────────────────────────────────────────
 *
 * `topics_list_box` pose l'icône en **style en ligne** sur le `<dl>` :
 * `style="background-image:url('…folder_locked.png')"`. Aucun sélecteur
 * n'atteint le contenu d'un style en ligne — on ne peut pas écrire
 * « quand l'adresse contient locked ». Il faut donc la lire, et c'est
 * la seule raison pour laquelle ce rond passe par du JavaScript.
 *
 * ── CE QU'ON FAIT DES SEPT AUTRES ───────────────────────────────────
 *
 * Forumactif distingue aussi le populaire, l'annonce, le post-it et
 * l'annonce globale. La maquette n'en montre aucun. On ne les invente
 * pas : « populaire » et « annonce » retombent sur neuf ou lu selon
 * qu'ils portent `_new`, ce qui est leur moitié utile — reste-t-il
 * quelque chose à lire ?
 */
export function etatDuSujet(adresse: string | null | undefined): EtatDeSujet {
  const nu = (adresse ?? "").toLowerCase();
  if (nu === "") return "lu";
  if (nu.includes("lock")) return "verrouille";
  return /(^|[^a-z])new/.test(nu) ? "neuf" : "lu";
}

/** Au-delà, ce n'est plus une étiquette mais une ligne d'étiquettes, et
 *  le titre ne se lit plus. */
//  QUATRE DEPUIS LE 28 DÉCEMBRE : la région s'ajoute à ce qu'on
//  écrivait déjà, « [PV][-16][TW : deuil][Johto] ».
const MAXIMUM = 4;

/** Une étiquette plus longue qu'un titre n'est pas une étiquette. */
const LONGUEUR_MAXIMALE = 16;

/** Les couleurs prises aux jetons de type, en clair et en sombre.
 *  Absentes exprès : sol, spectre, psy et dragon, déjà portées par
 *  FLASHBACK, TW, EVENT et FLASHFORWARD. */
type CouleurDeRegion =
  | "acier"
  | "combat"
  | "eau"
  | "electrik"
  | "fee"
  | "feu"
  | "glace"
  | "insecte"
  | "normal"
  | "plante"
  | "poison"
  | "roche"
  | "tenebres"
  | "vol";

export type Pastille = {
  /** Le texte affiché, en capitales. */
  readonly libelle: string;
  /** Le modificateur du composant `.wm-sujet`, déjà dessiné au § 4 de
   *  `css/13-composants.css` : « Libre, PV, -16, Terminé ».
   *
   *  ── ON NE REDESSINE PAS CE QUI EXISTE ───────────────────────────
   *
   *  La charte porte ce composant depuis le 11 octobre, contrastes
   *  mesurés compris — c'est là qu'est écrit « texte-doux, pas
   *  texte-pale : pale donne 4,16 en thème sombre et doux 5,51 ».
   *  Inventer ici quatre couleurs d'après la maquette aurait refait ce
   *  travail, moins bien.
   *
   *  Et le commentaire de ce composant dit son intention : « elle est
   *  posée par le gabarit, pas tapée par le joueur — sans elle on se
   *  retrouve avec [pv], (PV), P.V. et pv dans le même forum ». Le
   *  gabarit ne peut pas la poser, Forumactif n'a pas de champ pour
   *  ça ; mais la NORMALISATION, elle, se fait ici : `libelleCanonique`
   *  rend « PV » pour [pv] comme pour [Privé].
   *
   *  `libre` et `neutre` partagent le composant nu : c'est son état par
   *  défaut, et une étiquette inconnue n'a pas à se déguiser en
   *  étiquette connue. */
  readonly ton:
    | "libre"
    | "pv"
    | "16"
    | "termine"
    | "tw"
    | "flashback"
    | "flashforward"
    | "mj"
    | "event"
    | "tc"
    | `region-${CouleurDeRegion}`
    | "neutre";
  /** Ce que le TW annonce, s'il le dit : « deuil, violences » pour
   *  `[TW : deuil, violences]`. La pastille ne montre que « TW » ; la
   *  liste se déroule au clic, comme l'annexe des trigger warnings le
   *  demande. Absent pour toutes les autres. */
  readonly detail?: string;
};

export type TitreDeSujet = {
  readonly pastilles: readonly Pastille[];
  /** Le titre débarrassé de ses étiquettes. Jamais vide. */
  readonly titre: string;
};

/** La couleur d'une étiquette, d'après la maquette `301:13`.
 *
 *  Les tranches d'âge sont reconnues par leur FORME — un nombre avec un
 *  signe — et pas par une liste : « -16 », « -18 », « +16 » et « 18+ »
 *  s'écrivent tous, et personne n'ira ajouter « -21 » dans le code le
 *  jour où il sort. */
export function tonDeLEtiquette(libelle: string): Pastille["ton"] {
  const nu = libelle.toLocaleUpperCase("fr").replace(/\s+/g, " ").trim();
  if (/^[-+]?\s?\d{1,2}\s?[-+]?$/.test(nu) && /[-+]/.test(nu)) return "16";
  return TONS.get(nu) ?? "neutre";
}

/** Les mots que les joueurs écrivent, et la pastille de chacun.
 *
 *  « on s'occupe des tags sur les sujets (tw, terminé) » — 24 décembre.
 *  Callista a choisi d'ajouter FLASHBACK, MJ, EVENT et TC (topic
 *  commun), et que le « [Clôturé] » posé par la relève (0143) se lise
 *  comme TERMINÉ : c'est la même chose, dite par le Maître du Jeu. */
const TONS: ReadonlyMap<string, Pastille["ton"]> = new Map<string, Pastille["ton"]>([
  ...["LIBRE", "OUVERT"].map((m) => [m, "libre"] as const),
  ...["PV", "PRIVÉ", "PRIVE"].map((m) => [m, "pv"] as const),
  ...["TERMINÉ", "TERMINE", "CLOS", "FINI", "CLÔTURÉ", "CLOTURÉ", "CLÔTURE", "CLOTURE"]
    .map((m) => [m, "termine"] as const),
  ...["TW", "CW", "TRIGGER WARNING", "TRIGGER WARNINGS"].map((m) => [m, "tw"] as const),
  ...["FLASHBACK", "FLASH-BACK", "FLASH BACK", "FB"].map((m) => [m, "flashback"] as const),
  ...["FLASHFORWARD", "FLASH-FORWARD", "FLASH FORWARD", "FF"]
    .map((m) => [m, "flashforward"] as const),
  ...["MJ", "MAÎTRE DU JEU", "MAITRE DU JEU"].map((m) => [m, "mj"] as const),
  ...["EVENT", "ÉVÉNEMENT", "ÉVÈNEMENT", "EVENEMENT"].map((m) => [m, "event"] as const),
  ...["TC", "TOPIC COMMUN", "SUJET COMMUN"].map((m) => [m, "tc"] as const),
]);

/** Les régions du reste du monde, et Hisui.
 *
 *  « tu peux rajouter un tag par région ? » — 28 décembre. Le nom seul
 *  suffit : ni accent, ni majuscule, ni article n'est exigé. */
const REGIONS: ReadonlyMap<string, readonly [string, CouleurDeRegion]> = new Map<
  string,
  readonly [string, CouleurDeRegion]
>([
  ["KANTO", ["KANTO", "electrik"]],
  ["ILES SEVII", ["ÎLES SEVII", "vol"]],
  ["SEVII", ["ÎLES SEVII", "vol"]],
  ["JOHTO", ["JOHTO", "feu"]],
  ["HOENN", ["HOENN", "eau"]],
  ["SINNOH", ["SINNOH", "glace"]],
  ["HISUI", ["HISUI", "roche"]],
  ["UNYS", ["UNYS", "acier"]],
  ["KALOS", ["KALOS", "fee"]],
  ["ALOLA", ["ALOLA", "plante"]],
  ["GALAR", ["GALAR", "normal"]],
  ["PALDEA", ["PALDEA", "poison"]],
  ["SEPTENTRIA", ["SEPTENTRIA", "insecte"]],
  ["ARCHIPEL ORANGE", ["ARCHIPEL ORANGE", "feu"]],
  ["ILES ORANGE", ["ARCHIPEL ORANGE", "feu"]],
  ["FIORE", ["FIORE", "plante"]],
  ["ALMIA", ["ALMIA", "glace"]],
  ["OBLIVIA", ["OBLIVIA", "insecte"]],
  ["FERRUM", ["FERRUM", "combat"]],
  ["PASSIO", ["PASSIO", "vol"]],
  ["LENTIS", ["LENTIS", "tenebres"]],
]);

/** « L'Archipel Orange », « iles sevii », « Johto » → la pastille, ou
 *  `null` si ce n'est pas une région. */
function regionDe(libelle: string): Pastille | null {
  const cle = libelle.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase()
    .replace(/^(?:LES |L['’] ?)/, "");
  const r = REGIONS.get(cle);
  return r === undefined ? null : { libelle: r[0], ton: `region-${r[1]}` };
}

/** `TW : deuil, violences`, `TW - deuil`, `CW: sang` : le TW et ce
 *  qu'il annonce. Le séparateur est obligatoire : « TWO » n'en est pas
 *  un. */
const TW_DETAILLE = /^(TW|CW|TRIGGER WARNINGS?)\s*[:\-–—]\s*(.+)$/i;

/** Un TW peut dire plusieurs choses : il a droit à plus de place
 *  qu'une étiquette. */
const LONGUEUR_D_UN_TW = 140;

/** Le libellé affiché : celui du joueur, en capitales, sauf pour les
 *  trois étiquettes que la charte nomme — elles prennent SON orthographe.
 *
 *  C'est ce que le composant attendait du gabarit : [pv], (PV), P.V. et
 *  pv ne doivent pas faire quatre étiquettes différentes dans le même
 *  forum. La tranche d'âge, elle, garde ce qui est écrit : « -16 » et
 *  « -18 » ne veulent pas dire la même chose. */
export function libelleCanonique(libelle: string, ton: Pastille["ton"]): string {
  switch (ton) {
    case "libre":
      return "LIBRE";
    case "pv":
      return "PV";
    case "termine":
      return "TERMINÉ";
    case "tw":
      return "TW";
    case "flashback":
      return "FLASHBACK";
    case "flashforward":
      return "FLASHFORWARD";
    case "mj":
      return "MJ";
    case "event":
      return "EVENT";
    case "tc":
      return "TC";
    default:
      return libelle.toLocaleUpperCase("fr");
  }
}

/**
 * Sépare les étiquettes de tête du titre d'un sujet.
 *
 * Rend le titre tel quel, sans aucune pastille, dans tous les cas
 * douteux : pas de crochet, crochet vide, étiquette à rallonge, ou
 * titre qui ne serait plus QUE des étiquettes. **Un sujet sans pastille
 * est normal ; un sujet sans titre est une ligne qu'on ne peut plus
 * cliquer.**
 */
export function titreEtPastilles(brut: string): TitreDeSujet {
  const entier = brut.replace(/\s+/g, " ").trim();
  const pastilles: Pastille[] = [];
  let reste = entier;

  while (pastilles.length < MAXIMUM) {
    const trouve = /^\[\s*([^\]]{1,140}?)\s*\]\s*/.exec(reste);
    if (trouve === null) break;
    const libelle = trouve[1].replace(/\s+/g, " ").trim();
    //  ── LE TW DIT CE QU'IL ANNONCE ──────────────────────────────────
    //
    //  « [TW : deuil, violences] » dépassait les seize signes d'une
    //  étiquette et restait dans le titre, crochets compris. C'est
    //  justement le TW qu'on doit voir AVANT d'ouvrir le sujet.
    const tw = TW_DETAILLE.exec(libelle);
    if (tw !== null && libelle.length <= LONGUEUR_D_UN_TW) {
      pastilles.push({ libelle: "TW", ton: "tw", detail: tw[2].trim() });
      reste = reste.slice(trouve[0].length);
      continue;
    }
    //  AVANT LA LONGUEUR : « L'Archipel Orange » a dix-sept signes.
    const region = regionDe(libelle);
    if (region !== null) {
      pastilles.push(region);
      reste = reste.slice(trouve[0].length);
      continue;
    }
    if (libelle === "" || libelle.length > LONGUEUR_MAXIMALE) break;
    const ton = tonDeLEtiquette(libelle);
    pastilles.push({ libelle: libelleCanonique(libelle, ton), ton });
    reste = reste.slice(trouve[0].length);
  }

  //  Le titre était fait d'étiquettes et de rien d'autre : on rend tout,
  //  intact. Mieux vaut « [LIBRE] » en titre qu'une ligne muette.
  if (reste === "") return { pastilles: [], titre: entier };
  return { pastilles, titre: reste };
}
