// ════════════════════════════════════════════════════════════════════
//  src/application/bilan.ts
//  Le texte du bilan de clôture, tel qu'il est posté dans le sujet.
//
//  C'est le SEUL message que la relève publie pour une clôture, et il doit
//  rester lisible dans dix ans, sans JavaScript, sans CSS, sans Supabase
//  (planche 38, et §5 de la planche 45). Donc : du texte, des lignes
//  nommées, aucune mise en forme qui porterait du sens.
//
//  Fonction PURE. Les noms d'objets et d'espèces lui sont donnés déjà
//  résolus — c'est le cas d'usage qui interroge le catalogue. Ainsi le
//  texte se teste caractère par caractère, sans base ni réseau.
// ════════════════════════════════════════════════════════════════════

/** Un Pokémon nommé dans un bilan : de quoi l'écrire ET le dessiner.
 *
 *  `especeId` EST LÀ POUR LE SPRITE, et pour rien d'autre : le texte
 *  n'en a pas besoin. Il vaut `null` quand l'espèce est hors Pokédex
 *  — l'espèce de test — et la fiche n'affiche alors pas d'image. */
import { type Badge, ecrireLeBadge } from "./avantages.ts";
import { echapper, joindre } from "./fiche-de-combat.ts";
import { adresseDuSpriteFige } from "./sprite.ts";
import {
  adresseDeLOeuf,
  type AdresseDUnObjet,
  adresseParIdentifiant,
  type CarteDesVignettes,
} from "./vignette-objet.ts";

export type PokemonDuBilan = {
  readonly nom: string;
  readonly especeId: number | null;
  /** L'identifiant, quand on l'a.
   *
   *  ── POURQUOI IL EST FACULTATIF ───────────────────────────────
   *
   *  Le bilan POSTÉ n'en a pas besoin : il nomme déjà chaque Pokémon
   *  par `pokemon_nommes` (0053), et un identifiant dans un message
   *  de forum ne sert à personne.
   *
   *  LE RÉCAPITULATIF, LUI, EN A BESOIN : c'est par lui qu'il
   *  apparie un gain avec le membre d'équipe qui l'a fait, et donc
   *  qu'il peut montrer un sprite et une jauge au lieu d'écrire
   *  « ton Pokémon +285 ». » — 3 décembre. */
  readonly pokemonId?: string;
};

/** Un objet gagné ou dépensé, tel qu'il se dit et se dessine.
 *
 *  `objetId` EST FACULTATIF, et c'est ce qui décide de la vignette :
 *  sans lui, la ligne s'écrit en texte seul — l'état d'avant le
 *  3 décembre, et celui d'un appelant qui ne le passe pas. */
export type ObjetDuBilan = {
  readonly objet: string;
  readonly quantite: number;
  readonly objetId?: number;
};

export type LigneDeBilan = {
  readonly pseudo: string;
  readonly captures: readonly (PokemonDuBilan & {
    readonly niveau: number;
    /** Décidé à la rencontre. Absent quand l'espèce n'en a pas. */
    readonly sexe?: "m" | "f";
  })[];
  /** LE NOM, PAS L'IDENTIFIANT — et c'était une faute, trouvée le
   *  18 novembre. `Effets.xpParPokemon` est indexée par `pokemonId`, et
   *  cette ligne la recopiait telle quelle sous un champ `pokemon` : le
   *  bilan écrivait « EXPÉRIENCE : 3f2a7c1e-… +48 ».
   *
   *  Le décor du test écrivait un nom là où l'appelant passe un
   *  identifiant, donc aucun test ne pouvait le dire. Le champ s'appelle
   *  `nom` depuis, parce qu'un champ nommé `pokemon` accepte les deux
   *  sans broncher. */
  readonly experience: readonly (PokemonDuBilan & { readonly gain: number })[];
  readonly ajoutes: readonly ObjetDuBilan[];
  readonly consommes: readonly ObjetDuBilan[];
  readonly croisees: readonly PokemonDuBilan[];
  readonly pokedollarsAvant: number;
  readonly pokedollarsApres: number;
  /** Les œufs trouvés dans le sujet, comptés.
   *
   *  « Les œufs trouvés n'apparaissent pas encore dans le bilan » —
   *  22 décembre. Ils étaient au registre et versés à la clôture, mais
   *  aucune des deux vues ne les montrait. UN NOMBRE ET PAS UNE LISTE :
   *  l'espèce n'est tirée qu'à l'éclosion, donc deux œufs ne se
   *  distinguent en rien.
   *
   *  FACULTATIF pour ne pas réécrire chaque ligne de bilan des essais :
   *  absent vaut zéro. */
  readonly oeufs?: number;
  /** Les avantages de groupe comptés dans ces gains (0183). */
  readonly badges?: readonly Badge[];
};

/** Les milliers séparés par une espace insécable fine, comme dans la
 *  maquette : « 1 240 → 1 590 ». */
export function pokedollars(n: number): string {
  const signe = n < 0 ? "-" : "";
  const chiffres = Math.abs(n).toString();
  const groupes: string[] = [];
  for (let i = chiffres.length; i > 0; i -= 3) {
    groupes.unshift(chiffres.slice(Math.max(0, i - 3), i));
  }
  return signe + groupes.join(" ");
}

function quantifie(quantite: number, nom: string): string {
  return quantite === 1 ? `1 ${nom}` : `${quantite} ${nom}`;
}

function enumerer(morceaux: readonly string[]): string {
  return morceaux.join(" · ");
}

/** Ce qu'on écrit pour un joueur qui n'a rien gagné. Partagé pour que
 *  le module affiche la même phrase que le message posté. */
export const RIEN_A_VERSER = "Rien à verser pour ce sujet.";

/** Une rubrique du bilan : son étiquette, et ce qu'elle dit. */
export type Rubrique = {
  readonly etiquette: string;
  readonly valeur: string;
};

/** Les rubriques d'un joueur. Une rubrique absente n'est pas écrite : un
 *  bilan ne doit pas être une liste de « aucun » qu'il faut lire en
 *  entier pour trouver les deux lignes qui comptent.
 *
 *  ── POURQUOI C'EST EXPORTÉ, ET EN MORCEAUX ───────────────────────────
 *
 *  Le bilan existe à deux endroits : **posté** dans le sujet à la
 *  clôture, et **affiché** au-dessus du premier message pendant tout le
 *  RP (planche 38, `45-…` §5). Les deux doivent dire exactement la même
 *  chose — c'est la raison d'être de tout le partage de code entre le
 *  serveur et le navigateur.
 *
 *  S'ils sortaient de deux fonctions, ils divergeraient : pas le jour
 *  où on les écrit, le jour où on en corrige une seule. Le texte posté
 *  est donc `etiquette : valeur` recollé, et le module affiche les
 *  mêmes paires dans sa grille. Une rubrique ajoutée ici apparaît des
 *  deux côtés, sans qu'on y pense. */
/** Les cinq rubriques qui ne dépendent d'aucun solde. */
function rubriquesCommunes(
  l: Omit<LigneDeBilan, "pokedollarsAvant" | "pokedollarsApres">,
): Rubrique[] {
  const sortie: Rubrique[] = [];
  const pose = (etiquette: string, valeur: string) => sortie.push({ etiquette, valeur });

  if (l.captures.length > 0) {
    pose("CAPTURÉ", enumerer(l.captures.map((c) => `${c.nom} niv. ${c.niveau}`)));
  }
  if (l.croisees.length > 0) {
    pose("CROISÉ", enumerer(l.croisees.map((c) => c.nom)));
  }
  if (l.experience.length > 0) {
    pose("EXPÉRIENCE", enumerer(l.experience.map((x) => `${x.nom} +${x.gain}`)));
  }
  if (l.ajoutes.length > 0) {
    pose("AJOUTÉ AU SAC", enumerer(l.ajoutes.map((o) => quantifie(o.quantite, o.objet))));
  }
  if (l.consommes.length > 0) {
    pose("CONSOMMÉ", enumerer(l.consommes.map((o) => quantifie(o.quantite, o.objet))));
  }
  return sortie;
}

/** Un Pokémon dessiné dans une section du bilan.
 *
 *  `especeId` À `null` N'EST PAS UNE RAISON DE LE SORTIR. C'était le
 *  cas avant le 7 décembre, et ça se tenait tant qu'une rubrique en
 *  texte le nommait à côté ; maintenant que la carte EST le texte, un
 *  Pokémon sans sprite disparaîtrait du bilan. La carte se dessine
 *  sans image — elle porte déjà son nom et sa légende en toutes
 *  lettres. */
export type SpriteDuBilan = {
  readonly especeId: number | null;
  readonly nom: string;
  readonly legende: string;
};

/** Un objet dessiné dans une section du bilan.
 *
 *  MÊME RAISON POUR `adresse` À `null` : un objet sans vignette garde
 *  sa carte, parce que c'est elle qui le nomme. */
export type ObjetDessine = {
  readonly adresse: string | null;
  readonly nom: string;
  readonly quantite: number;
};

/** Une section du bilan : un titre, et ce qu'il y a dessous. */
export type SectionDuBilan = {
  readonly titre: string;
  readonly pokemons?: readonly SpriteDuBilan[];
  readonly objets?: readonly ObjetDessine[];
};

/** « niv. 12 · ♀ » — le sexe seulement quand l'espèce en a un.
 *
 *  ICI, POUR LES DEUX VUES : le message posté et l'écran de fin de
 *  combat écrivent la même légende sous une capture. */
export function legendeDeCapture(niveau: number, sexe?: "m" | "f"): string {
  return sexe === undefined ? `niv. ${niveau}` : `niv. ${niveau} · ${sexe === "m" ? "♂" : "♀"}`;
}

/*  ── CINQ SECTIONS, ET PLUS DEUX RANGÉES PLUS CINQ LIGNES ──────────

    « Dans le bilan du sujet, tu affiches à la fois en texte et en
    card+sprite les pokémons, ça fait doublon. bien séparer les
    pokémons vus & capturés ainsi que les objets utilisés et trouvés. »
    — 7 décembre 2026.

    LE DOUBLON ÉTAIT RÉEL, et il venait d'une prudence : le bilan « doit
    rester lisible dans dix ans, sans JavaScript, sans CSS » (planche
    38), donc les images AJOUTAIENT au texte au lieu de le remplacer.
    Seulement la carte porte DÉJÀ son nom et sa légende en toutes
    lettres — sans feuille de style, elle se lit « Farfuret niv. 19 ».
    Le texte n'avait pas disparu : il était écrit deux fois.

    CE QUI RESTE À VÉRIFIER, DU COUP : qu'aucune carte ne puisse
    exister sans son texte. C'est pour ça que `especeId` et `adresse`
    nuls ne sortent plus personne de la liste.

    ── LES CINQ SÉPARÉES, ET DANS CET ORDRE ──────────────────────────

    Capturé, croisé, expérience, trouvé, utilisé. C'est l'ordre des
    rubriques en texte depuis le 18 novembre — « ce qu'on emporte, puis
    ce qui a grandi, puis ce qu'on a vu passer » — avec les objets
    derrière, et il ne change pas : le panneau du navigateur affiche
    les mêmes cinq catégories dans le même ordre, et un essai le tient.

    ── CE QU'ON NE REDIT PAS ─────────────────────────────────────────

    Une espèce capturée dans ce sujet ne reparaît pas sous « croisé » :
    la capturer, c'est l'avoir vue, et la règle date du 18 novembre —
    « on garde la PREMIÈRE mention, donc la plus forte ». L'expérience,
    elle, reste indépendante : elle parle de VOTRE équipe, pas de ce
    que vous avez rencontré, et un Pokémon à vous qui monte d'un
    niveau n'a rien à voir avec un Farfuret croisé. */
export function sectionsDuBilan(
  l: Omit<LigneDeBilan, "pokedollarsAvant" | "pokedollarsApres">,
  vignettes: CarteDesVignettes | AdresseDUnObjet | null = null,
  /** L'image de l'œuf (`adresseDeLOeuf`), ou `null` : l'œuf garde
   *  sa carte, sans dessin. */
  imageDeLOeuf: string | null = null,
): readonly SectionDuBilan[] {
  const sortie: SectionDuBilan[] = [];
  //  ── UNE CARTE, OU LE COMPOSEUR ENTIER ─────────────────────────────
  //
  //  « Normalement on a 3 images pour les morceaux de fossiles, je les
  //  avais fournies » — 22 décembre. Elles sont dans `img/fossiles/`,
  //  et `composerLesAdresses` les trouve. Mais cette fonction ne lisait
  //  que la carte des vignettes, celle de PokéAPI, où les fossiles ne
  //  sont pas : le morceau de Fossile Plaque n'avait pas d'image. Un
  //  appelant qui passe le composeur a maintenant les deux sources.
  const adresse: AdresseDUnObjet = typeof vignettes === "function"
    ? vignettes
    : (id) => adresseParIdentifiant(vignettes, id);

  if (l.captures.length > 0) {
    sortie.push({
      titre: "CAPTURÉ",
      pokemons: l.captures.map((c) => ({
        especeId: c.especeId,
        nom: c.nom,
        legende: legendeDeCapture(c.niveau, c.sexe),
      })),
    });
  }

  //  CAPTURÉE, DONC DÉJÀ VUE. Et une espèce croisée deux fois dans le
  //  même sujet ne se compte qu'une fois : c'est une ESPÈCE qu'on a
  //  vue, pas une rencontre.
  const prises = new Set(
    l.captures.map((c) => c.especeId).filter((x): x is number => x !== null),
  );
  const vues = new Set<number>();
  const croisees = l.croisees.filter((c) => {
    if (c.especeId === null) return true;
    if (prises.has(c.especeId) || vues.has(c.especeId)) return false;
    vues.add(c.especeId);
    return true;
  });
  if (croisees.length > 0) {
    sortie.push({
      titre: "CROISÉ",
      //  PAS DE LÉGENDE : le titre de la section la dit déjà, et
      //  « croisé » écrit sous chaque carte d'une section « CROISÉ »
      //  est exactement le doublon qu'on vient de retirer.
      pokemons: croisees.map((c) => ({ especeId: c.especeId, nom: c.nom, legende: "" })),
    });
  }

  if (l.experience.length > 0) {
    sortie.push({
      titre: "EXPÉRIENCE",
      pokemons: l.experience.map((x) => ({
        especeId: x.especeId,
        nom: x.nom,
        legende: `+${x.gain} XP`,
      })),
    });
  }

  //  ── « TROUVÉ » ET « UTILISÉ », SES MOTS ─────────────────────────
  //
  //  C'étaient « AJOUTÉ AU SAC » et « CONSOMMÉ ». Deux étiquettes
  //  longues pour deux idées courtes, et ce ne sont pas les siennes.
  for (
    const [titre, liste] of [
      ["TROUVÉ", l.ajoutes],
      ["UTILISÉ", l.consommes],
    ] as const
  ) {
    const objets: ObjetDessine[] = liste.map((o) => ({
      adresse: adresse(o.objetId ?? null),
      nom: o.objet,
      quantite: o.quantite,
    }));
    //  L'ŒUF EST UNE TROUVAILLE, avec les objets : on le trouve au sol
    //  en fouillant, comme eux. Il ne va pas dans le sac mais en boîte,
    //  et sa carte le dit en se nommant « Œuf ».
    if (titre === "TROUVÉ" && (l.oeufs ?? 0) > 0) {
      objets.push({ adresse: imageDeLOeuf, nom: "Œuf", quantite: l.oeufs ?? 0 });
    }
    if (objets.length === 0) continue;
    sortie.push({ titre, objets });
  }

  return sortie;
}

/** La vignette d'un Pokémon du bilan : le sprite, son nom, sa légende.
 *
 *  PLUS PETITE QUE LA FICHE DE COMBAT, et c'est volontaire : un bilan
 *  à quatre joueurs peut en aligner vingt, là où un combat en montre
 *  deux. La fiche de combat sert à comparer ; celle-ci sert à
 *  reconnaître.
 *
 *  LE NOM EST LA SEULE PARTIE OBLIGATOIRE. Sans feuille de style et
 *  sans image, cette carte se lit « Farfuret niv. 19 » — c'est ce qui
 *  permet au bilan de ne plus répéter la même chose en dessous. */
function vignette(s: SpriteDuBilan, racine: string): string {
  const adresse = s.especeId === null ? null : adresseDuSpriteFige(racine, s.especeId);
  return joindre([
    '<span class="wm-bilanp__prise">',
    adresse === null
      ? ""
      : `<img class="wm-bilanp__sprite" src="${echapper(adresse)}" alt="" loading="lazy">`,
    //  ── L'ESPACE EST DANS LE HTML, PAS DANS LE CSS ──────────────
    //
    //  TROUVÉ LE 7 DÉCEMBRE, en retirant les lignes de texte. Sans
    //  feuille de style, trois `<span>` collés donnent
    //  « CAPTURÉFarfuretniv. 19 » : c'est le CSS qui les écartait, et
    //  le bilan « doit rester lisible dans dix ans, sans JavaScript,
    //  sans CSS » (planche 38). Tant qu'une rubrique en texte disait
    //  la même chose en dessous, ça ne se voyait pas.
    //
    //  L'ESPACE EST EN TÊTE DU SPAN, et pas entre les deux : la carte
    //  est un `flex` en colonne, donc une espace au début d'un enfant
    //  est retirée à l'affichage, alors qu'un nœud de texte ENTRE
    //  deux enfants deviendrait un troisième enfant — une ligne vide
    //  dans la carte.
    `<span class="wm-bilanp__nom"> ${echapper(s.nom)}</span>`,
    s.legende === "" ? "" : `<span class="wm-bilanp__legende"> ${echapper(s.legende)}</span>`,
    "</span>",
  ]);
}

function vignetteDObjet(o: ObjetDessine): string {
  return joindre([
    '<span class="wm-bilanp__objet">',
    o.adresse === null
      ? ""
      : `<img class="wm-bilanp__objet-image" src="${echapper(o.adresse)}" alt="" ` +
        'loading="lazy">',
    //  MÊME RAISON QUE POUR LA VIGNETTE D'UN POKÉMON : l'espace est
    //  dans le HTML, en tête du span.
    `<span class="wm-bilanp__objet-nom"> ${echapper(o.nom)}</span>`,
    `<span class="wm-bilanp__objet-dit"> ${echapper(`× ${o.quantite}`)}</span>`,
    "</span>",
  ]);
}

export function rubriques(l: LigneDeBilan): readonly Rubrique[] {
  const sortie = rubriquesCommunes(l);
  if (l.pokedollarsApres !== l.pokedollarsAvant) {
    sortie.push({
      etiquette: "POKÉDOLLARS",
      valeur: `${pokedollars(l.pokedollarsAvant)} → ${pokedollars(l.pokedollarsApres)}`,
    });
  }
  return sortie;
}

/** Ce qu'un joueur a fait dans un sujet encore ouvert. */
export type LigneEnAttente =
  & Omit<LigneDeBilan, "pokedollarsAvant" | "pokedollarsApres">
  & { readonly pokedollars: number };

/** Les mêmes rubriques, pour le module affiché pendant le RP.
 *
 *  UNE SEULE DIFFÉRENCE, ET ELLE EST DE FOND : le bilan posté écrit un
 *  solde — « 1 240 → 1 590 » — parce qu'à la clôture le serveur connaît
 *  la bourse. Le module, lui, n'a pas à la connaître et ne doit surtout
 *  pas en afficher une : **rien n'est acquis avant la clôture**
 *  (`45-…` règle 1). Il écrit donc un écart en attente, « +350 ».
 *
 *  Les cinq autres rubriques sont les mêmes lignes de code que celles
 *  du message posté. C'est voulu : les deux doivent dire la même chose,
 *  et une rubrique ajoutée apparaît des deux côtés sans qu'on y pense. */
export function rubriquesEnAttente(l: LigneEnAttente): readonly Rubrique[] {
  const sortie = rubriquesCommunes(l);
  if (l.pokedollars !== 0) {
    const signe = l.pokedollars > 0 ? "+" : "−";
    sortie.push({
      etiquette: "POKÉDOLLARS",
      valeur: `${signe}${pokedollars(Math.abs(l.pokedollars))}`,
    });
  }
  return sortie;
}

/**
 * Le bilan complet d'une clôture.
 *
 * Le code de vérification est écrit en toutes lettres, parce qu'un joueur
 * qui conteste doit pouvoir le recopier. Le marqueur technique, lui, est
 * ajouté par l'adaptateur Forumactif : ce fichier ne connaît pas le forum.
 */
export function redigerLeBilan(
  lignes: readonly LigneDeBilan[],
  racine: string,
  //  LE COMPOSEUR ENTIER, depuis le 22 décembre : c'est lui qui connaît
  //  `img/fossiles/`. La carte seule reste acceptée.
  vignettes: CarteDesVignettes | AdresseDUnObjet | null = null,
): string {
  const dedans: string[] = [
    '<p class="wm-bilanp__titre">Sujet clôturé. Tout est versé, d\'un seul coup.</p>',
  ];

  for (const l of lignes) {
    //  ── UN BLOC PAR JOUEUR, COMME LE BILAN DU SUJET (piste D) ─────
    //
    //  « La D » — 23 décembre, pour le message de clôture : le même
    //  bilan avant et après. Chaque joueur a son bloc, l'équipe d'un
    //  côté, ce qu'il a pris et laissé de l'autre. À deux joueurs ou
    //  plus, le script du forum en fait des onglets ; sans script, les
    //  blocs se suivent, et tout se lit.
    //
    //  LE PSEUDO AVEC SON ARROBASE, plus en capitales : l'arobase suffit
    //  à le distinguer d'une rubrique sans feuille de style, et le
    //  script relit ce nom pour trouver l'avatar du personnage.
    dedans.push(
      '<div class="wm-bilanp__joueur">',
      `<p class="wm-bilanp__pseudo">@${echapper(l.pseudo)}</p>`,
    );

    //  ── CINQ SECTIONS, CHACUNE SOUS SON TITRE ────────────────────
    //
    //  « ça fait doublon. bien séparer les pokémons vus & capturés
    //  ainsi que les objets utilisés et trouvés. » — 7 décembre.
    //
    //  LE TITRE EST DU TEXTE, PAS UN STYLE : sans feuille de style,
    //  « CAPTURÉ » suivi de « Farfuret niv. 19 » se lit encore, et
    //  c'est toute la raison pour laquelle on peut retirer les lignes
    //  qui disaient la même chose en dessous.
    const sections = sectionsDuBilan(l, vignettes, adresseDeLOeuf(racine));
    const ecrire = (s: SectionDuBilan): string[] => {
      const sortie = [`<p class="wm-bilanp__section">${echapper(s.titre)}</p>`];
      if (s.pokemons !== undefined) {
        sortie.push(
          '<div class="wm-bilanp__prises">',
          ...s.pokemons.map((x) => vignette(x, racine)),
          "</div>",
        );
      }
      if (s.objets !== undefined) {
        sortie.push(
          '<div class="wm-bilanp__objets">',
          ...s.objets.map((o) => vignetteDObjet(o)),
          "</div>",
        );
      }
      return sortie;
    };

    //  ── ET LES POKÉDOLLARS, QUI N'ONT PAS DE CARTE ───────────────
    //
    //  La seule rubrique qui reste en ligne de texte, parce qu'elle
    //  ne nomme rien : c'est un solde avant et après, et une carte
    //  n'y ajouterait qu'un cadre.
    const r = rubriques(l).filter((x) => x.etiquette === "POKÉDOLLARS");
    if (sections.length === 0 && r.length === 0) {
      //  Un joueur présent au registre mais sans aucun effet : on le
      //  dit, plutôt que de laisser une colonne vide qui ressemble à
      //  un bogue.
      dedans.push(`<p class="wm-bilanp__rien">${echapper(RIEN_A_VERSER)}</p>`, "</div>");
      continue;
    }

    //  L'ÉQUIPE À GAUCHE, LE RESTE À DROITE — l'ordre de lecture du
    //  bilan du sujet. Sans feuille de style, l'expérience vient donc
    //  en premier, puis le reste.
    const equipe = sections.filter((s) => s.titre === "EXPÉRIENCE");
    const butin = [
      ...["CAPTURÉ", "TROUVÉ", "UTILISÉ", "CROISÉ"].flatMap((titre) =>
        sections.filter((s) => s.titre === titre)
      ),
    ];
    dedans.push('<div class="wm-bilanp__corps">');
    if (equipe.length > 0) {
      dedans.push('<div class="wm-bilanp__equipe">', ...equipe.flatMap(ecrire), "</div>");
    }
    if (butin.length > 0 || r.length > 0) {
      dedans.push('<div class="wm-bilanp__butin">', ...butin.flatMap(ecrire));
      if (r.length > 0) {
        dedans.push(
          '<ul class="wm-bilanp__lignes">',
          //  LE « : » EST DU TEXTE, PAS UN `::after`. Sans feuille de
          //  style, « POKÉDOLLARS 1 240 → 1 590 » se lit moins bien
          //  que « POKÉDOLLARS : 1 240 → 1 590 ».
          ...r.map((x) =>
            '<li class="wm-bilanp__ligne">' +
            `<span class="wm-bilanp__etiquette">${echapper(x.etiquette)}</span> : ` +
            `<span class="wm-bilanp__valeur">${echapper(x.valeur)}</span></li>`
          ),
          "</ul>",
        );
      }
      dedans.push("</div>");
    }
    dedans.push("</div>", ...(l.badges ?? []).map(ecrireLeBadge), "</div>");
  }

  return joindre(['<div class="wm-bilanp">', ...dedans, "</div>"]);
}

/** Le refus, quand il manque quelque chose à quelqu'un.
 *
 *  « On ne grise pas le bouton : on explique » (planche 38). Le joueur
 *  doit savoir quoi racheter, et savoir que rien n'a bougé. */
export type ManqueLisible = {
  readonly pseudo: string;
  readonly manques: readonly string[];
};

export function redigerLeRefus(
  manques: readonly ManqueLisible[],
  code: string,
): string {
  const texte: string[] = ["Rien n'a été versé : il manque quelque chose."];

  for (const m of manques) {
    texte.push("", m.pseudo.toUpperCase());
    for (const quoi of m.manques) texte.push(`— ${quoi}`);
  }

  texte.push(
    "",
    "Le registre du sujet est intact : rien n'est perdu, rien n'a bougé " +
      "dans les sacs ni dans les boîtes. Rachetez ce qui manque, puis " +
      "redemandez la clôture.",
    "",
    `CODE : ${code}`,
  );
  return texte.join("\n");
}
