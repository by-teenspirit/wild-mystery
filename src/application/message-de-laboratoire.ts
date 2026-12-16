// ════════════════════════════════════════════════════════════════════
//  src/application/message-de-laboratoire.ts
//
//  L'encadré que le Maître du Jeu poste quand le laboratoire a fini :
//  le pokémon réveillé, avec son sprite.
//
//  « Améliore visuellement, affiche le pokémon en question, fais une
//  card comme d'habitude » — 14 décembre, sur /t99#15814.
//
//  ── CE QUI ÉTAIT POSTÉ, ET POURQUOI ÇA NE SUFFISAIT PLUS ────────────
//
//  Du texte pur. `resurrection.ts` l'a voulu ainsi le 4 décembre, et
//  son argument tient toujours : « un message du forum se relit dans
//  dix ans, sans notre CSS et sans notre JavaScript ». Sauf que la
//  rencontre, le combat, la fouille et la pension ont tous reçu leur
//  encadré depuis, et que le retour du laboratoire était devenu le
//  seul message du Maître du Jeu à sortir en paragraphes nus. Le
//  joueur ouvre son sujet et voit quatre cartes et une ligne de texte.
//
//  LA PHRASE RESTAIT LA PHRASE — jusqu'au 14 décembre au soir.
//
//  ── LA CARTE COMPOSE, ELLE NE RECOPIE PLUS (14 décembre, le soir) ───
//
//  « Tu peux mettre plutôt : félicitations, Anorith rejoint ton
//  équipe ! Et ensuite, mettre le nom du pokémon, et affiche en
//  dessous, son sexe et son niveau de manière hiérarchique ? »
//
//  Ce fichier a cessé d'empiler les deux phrases de `blocDeResurrection`
//  pour composer QUATRE RANGS : l'annonce, le nom, les traits, la
//  provenance. Une phrase, ça se lit d'un bout à l'autre ; quatre rangs,
//  ça se survole — et un retour du laboratoire se survole.
//
//  ON N'A PAS CASSÉ « UNE SEULE VÉRITÉ » POUR AUTANT, et c'est la
//  question qu'il faut se poser avant d'accepter ce changement. Les
//  FAITS viennent toujours du même objet `Resurrection` : l'espèce, le
//  niveau, le sexe, le chromatique, le fossile, la destination. Ce qui
//  diverge, c'est la mise en page, et c'est le travail de ce fichier.
//  Ce qui ne doit JAMAIS diverger, c'est une valeur — et aucune valeur
//  n'est recalculée ici.
//
//  LE BILAN EN TEXTE GARDE SES PHRASES. `redigerLeBilanDuLaboratoire`
//  ne bouge pas : c'est la version sans racine, et c'est aussi ce qui
//  est déjà posté dans les vieux sujets. Deux formulations existent
//  donc, l'une en carte et l'autre en texte. C'est assumé et borné :
//  elles disent les mêmes faits, et en production la racine est
//  toujours là.
//
//  SANS CSS, LES QUATRE RANGS RESTENT QUATRE PHRASES lisibles dans
//  l'ordre — c'est pour ça que les traits sont séparés par une espace
//  écrite dans le HTML et pas par une marge. La leçon est celle de
//  `bilan.ts`, 7 décembre : « CAPTURÉFarfuretniv. 19 ».
//
//  ── POURQUOI LE SPRITE VIENT DU VERDICT ─────────────────────────────
//
//  `VerdictDeFossile` porte `especeId`, et c'est la seule source qu'on
//  accepte : la leçon du 4 décembre, écrite en toutes lettres dans
//  `resurrection.ts`, est qu'une valeur qui vit à deux endroits finit
//  par y valoir deux choses. La file porte aussi une espèce — celle
//  que la base CHOISIRA — mais c'est le verdict qui dit celle qu'elle
//  a choisie.
//
//  ── L'ALTERNATIVE PORTE LE NOM ──────────────────────────────────────
//
//  Pas `alt=""`. Forumactif remplit les alternatives vides tout seul,
//  avec le titre du sujet et le nom du fichier : relevé le 18 novembre
//  sur /t1000, `alt="Sujet 2 21"`. Un sprite qui ne charge pas
//  afficherait donc « Ramener un fossile à la vie 345 » au milieu de
//  la carte. `fiche-de-combat.ts` a fait ce chemin avant nous.
//
//  ── UN REFUS N'A PAS DE SPRITE ──────────────────────────────────────
//
//  Il n'y a pas d'espèce à montrer : rien n'a été réveillé. Il garde
//  donc ses phrases, dans le même cadre que le reste — le joueur ne
//  doit pas apprendre à lire deux encadrés pour deux réponses du même
//  Maître du Jeu, et c'est déjà l'argument de `enveloppe`.
//
//  ── LE MARQUEUR N'EST PAS ICI ───────────────────────────────────────
//
//  L'adaptateur Forumactif le pose, comme pour la fouille et la
//  rencontre. Ce fichier ne connaît pas le forum.
// ════════════════════════════════════════════════════════════════════

import { echapper, enveloppe, joindre } from "./fiche-de-combat.ts";
import { blocDeRefus, type Resurrection } from "./resurrection.ts";
import { adresseDuSpriteFige } from "./sprite.ts";

/** Ce qu'il faut pour dessiner un réveil : les mots de `resurrection.ts`
 *  et de quoi aller chercher le sprite. */
export type ReveilAMontrer = Resurrection & {
  /** L'espèce choisie par la base. Du verdict, jamais de la file. */
  readonly especeId: number;
  /*  ── CE QUE LA BULLE AJOUTE, ET RIEN D'AUTRE (14 décembre) ───────

      « Tu peux mettre une infobulle au pokémon qu'on récupère ? »

      UNE BULLE QUI RÉPÈTE LA PHRASE NE SERT À RIEN. Le fossile,
      l'espèce, le niveau, le sexe et le chromatique sont déjà écrits
      juste à côté, en toutes lettres. Ce qui manque au joueur qui
      reçoit une espèce qu'il n'a jamais vue, ce sont ses TYPES — et
      son TALENT, qui n'est écrit nulle part alors que la base vient
      de le tirer.

      LES DEUX SONT FACULTATIFS. Sans eux la bulle montre le nom, le
      niveau et le sexe, et c'est déjà ce qu'elle a demandé le
      1er décembre pour la bulle de la rencontre. */
  readonly talent?: string | null;
  readonly types?: readonly string[];
};

/** La forme d'un nom de type, comme dans `fiche-de-combat.ts` : des
 *  minuscules sans accent, telles que `data/especes-fiches.json` les
 *  écrit. Ce qui n'y ressemble pas n'est pas une pastille. */
const FORME_DE_TYPE = /^[a-z]+$/;

/** L'infobulle d'un pokémon réveillé, ou `null` si elle n'a rien à
 *  dire de plus que la phrase.
 *
 *  LES MÊMES CLASSES QUE LA BULLE DU COMBAT — `.wm-infobulle` de la
 *  planche 39 —, donc la même feuille et le même comportement : elle
 *  s'ouvre au survol ET au clavier, sans JavaScript. Un message est du
 *  HTML posé dans un sujet ; personne ne vient l'animer après coup.
 *
 *  POURQUOI PAS `infobulle()` DE `fiche-de-combat.ts` : elle exige une
 *  attaque et une défense, que le laboratoire n'a pas — un pokémon qui
 *  vient de naître n'a pas de fiche de combat. L'assouplir aurait fait
 *  apparaître des bulles dans les cartes de combat là où il n'y en
 *  avait pas. */
function bulle(r: ReveilAMontrer): string | null {
  const talent = typeof r.talent === "string" ? r.talent.trim() : "";
  const types = (r.types ?? []).filter((t) => FORME_DE_TYPE.test(t));
  const sexeConnu = r.sexe === "m" || r.sexe === "f";

  //  RIEN À AJOUTER, PAS DE BULLE. Une bulle vide qui s'ouvre au
  //  survol est pire qu'aucune : elle promet une information.
  //
  //  LE SEXE NE JUSTIFIE PLUS UNE BULLE DEPUIS LE SOIR DU 14 DÉCEMBRE.
  //  Il est écrit en clair sur la carte, dans le rang des traits ; une
  //  bulle qui ne porterait que lui ferait survoler pour relire ce
  //  qu'on a déjà sous les yeux. Seuls le TALENT et les TYPES, qui ne
  //  sont nulle part ailleurs, ouvrent encore la bulle. C'est la règle
  //  d'origine de cette bulle, appliquée à la carte telle qu'elle est
  //  maintenant.
  if (talent === "" && types.length === 0) return null;

  const morceaux: string[] = [
    '<span class="wm-infobulle" role="tooltip">',
    '<span class="wm-infobulle__tete">',
    `<span class="wm-infobulle__nom">${echapper(r.espece)}</span>`,
    `<span class="wm-infobulle__niveau">Niv. ${r.niveau}</span>`,
    "</span>",
  ];

  const signes: string[] = [];
  if (sexeConnu) {
    //  LE SIGNE SE VOIT, LE MOT S'ENTEND : un lecteur d'écran dit
    //  « ordinal masculin » pour ♂. Même traitement que la bulle du
    //  combat, au caractère près.
    signes.push(
      `<span class="wm-infobulle__sexe" data-wm-sexe="${r.sexe}"` +
        ` role="img" aria-label="${r.sexe === "f" ? "Femelle" : "Mâle"}">` +
        `${r.sexe === "f" ? "♀" : "♂"}</span>`,
    );
  }
  if (talent !== "") {
    signes.push(`<span class="wm-infobulle__talent">${echapper(talent)}</span>`);
  }
  if (signes.length > 0) {
    morceaux.push('<span class="wm-infobulle__signes">', ...signes, "</span>");
  }

  if (types.length > 0) {
    morceaux.push('<span class="wm-infobulle__types">');
    for (const type of types) {
      morceaux.push(
        `<span class="wm-infobulle__type" data-wm-type="${type}">` +
          `${echapper(type.charAt(0).toUpperCase() + type.slice(1))}</span>`,
      );
    }
    morceaux.push("</span>");
  }

  morceaux.push("</span>");
  return joindre(morceaux);
}

/** Où le pokémon est allé, dit du point de vue du joueur.
 *
 *  « Tes boîtes » AU PLURIEL depuis la `0119` : il y en a quinze, et
 *  le carnet dit laquelle. Le singulier de `resurrection.ts` datait du
 *  temps où il y en avait trois. */
function destination(ou: Resurrection["ou"]): string {
  return ou === "equipe" ? "ton équipe" : "tes boîtes";
}

/** Le pronom de l'annonce, accordé au sexe.
 *
 *  ── UNE DÉCISION QUE JE N'AI PAS PU ÉVITER (16 décembre) ────────────
 *
 *  La variante choisie ne répète plus le nom dans l'annonce : « il
 *  rejoint ton équipe » plutôt que « Lilia rejoint ton équipe ». Le
 *  pronom demande donc un accord, et la maquette n'en montrait qu'un.
 *
 *  UN SEXE INCONNU PREND « IEL ». J'avais mis « il », en expliquant
 *  que le français n'avait pas de pronom neutre d'usage courant.
 *  Callista a tranché le 16 décembre : « quand on n'a pas le pronom,
 *  sinon on dit iel ». C'est son forum et c'est sa langue ; « il »
 *  pour un Métamorph lui donnait un genre qu'il n'a pas, ce qui est
 *  exactement ce que le reste de la carte se refuse à faire.
 *
 *  C'EST LE SEUL ENDROIT DE LA CARTE OÙ LE SEXE EST DEVINÉ plutôt que
 *  montré. Le signe du rang d'identité, lui, ne s'écrit toujours pas
 *  quand on ne sait pas. */
function pronom(sexe: ReveilAMontrer["sexe"]): string {
  if (sexe === "f") return "elle";
  if (sexe === "m") return "il";
  return "iel";
}

/** Le rang d'identité : le nom, le sexe, le niveau — et le chromatique
 *  s'il y a lieu.
 *
 *  ── UNE SEULE LIGNE, CHOISIE SUR MAQUETTE (16 décembre) ─────────────
 *
 *  Cinq hiérarchies lui ont été montrées ; celle-ci est la B. « Lilia ♂
 *  Niv. 5 » est la forme qu'on lit partout ailleurs dans les jeux, et
 *  elle tient sur un téléphone sans rien plier — ce que la colonne de
 *  trois rangs ne garantissait pas.
 *
 *  LE NOM N'EST PLUS RÉPÉTÉ. L'annonce dit « il rejoint ton équipe », le
 *  rang dit qui. Deux fois le même mot à deux lignes d'écart était le
 *  défaut de la version d'avant.
 *
 *  L'ORDRE EST CELUI QU'ELLE A DEMANDÉ — « son sexe et son niveau ».
 *
 *  LE SIGNE SE VOIT, LE MOT S'ENTEND, comme dans la bulle : un lecteur
 *  d'écran dit « ordinal masculin » pour ♂. Le `role="img"` et
 *  l'`aria-label` sont ce qui rend le signe prononçable.
 *
 *  UN SEXE INCONNU N'ÉCRIT RIEN : « un ? à la place du sexe d'un
 *  Métamorph dirait qu'il en a un qu'on ignore ; il n'en a pas. »
 *
 *  LE CHROMATIQUE EST UN TRAIT, PAS UNE DÉCORATION. Il était noyé dans
 *  la phrase (« ..., mâle, CHROMATIQUE. ») ; c'est la seule chose de
 *  cette carte qu'un joueur raconte ensuite à quelqu'un d'autre. */
function rangDIdentite(r: ReveilAMontrer): readonly string[] {
  const bouts: string[] = [`<span class="wm-labo__nom">${echapper(r.espece)}</span>`];
  if (r.sexe === "m" || r.sexe === "f") {
    bouts.push(
      `<span class="wm-labo__sexe" data-wm-sexe="${r.sexe}"` +
        ` role="img" aria-label="${r.sexe === "f" ? "Femelle" : "Mâle"}">` +
        `${r.sexe === "f" ? "♀" : "♂"}</span>`,
    );
  }
  bouts.push(`<span class="wm-labo__niveau">Niv. ${r.niveau}</span>`);
  if (r.chromatique) {
    bouts.push('<span class="wm-labo__chromatique">Chromatique</span>');
  }
  return bouts;
}

/** Le bloc d'un pokémon réveillé : le sprite à gauche, quatre rangs à
 *  droite.
 *
 *  ── POURQUOI LE FOSSILE RESTE ÉCRIT ─────────────────────────────────
 *
 *  Elle n'a pas demandé ce rang-là, et on l'a gardé pour une raison
 *  qui ne se voit pas sur un fossile tout seul : UN PANIER EN REND
 *  CINQ D'UN COUP, dans un seul message. Sans le nom du fossile, le
 *  joueur qui a envoyé un Fossile Griffe, un Fossile Racine et un Vieil
 *  Ambre lit trois félicitations et ne sait plus laquelle répond à
 *  quoi. C'est le rang le plus discret de la carte, et c'est voulu.
 *
 *  « DEPUIS TON FOSSILE GRIFFE. » ET PAS « RÉVEILLÉ DEPUIS » : le
 *  participe s'accorderait avec le sexe du pokémon, et on ne va pas
 *  conjuguer une carte. */
export function blocMontre(r: ReveilAMontrer, racine: string): readonly string[] {
  const adresse = adresseDuSpriteFige(racine, r.especeId);

  const dedans: string[] = ['<div class="wm-labo__reveil">'];

  //  PAS D'IMAGE PLUTÔT QU'UNE IMAGE CASSÉE : une espèce hors Pokédex
  //  n'a pas de sprite, et la carte doit tenir debout sans lui. Même
  //  règle que `fiche()`.
  if (adresse !== null) {
    const infobulle = bulle(r);
    //  `tabindex="0"` PARCE QU'UNE BULLE AU SURVOL N'EXISTE PAS AU
    //  CLAVIER, et `:focus-within` l'ouvre comme `:hover`. La carte de
    //  dresseur le fait depuis le 30 octobre.
    //
    //  SANS BULLE, PAS DE `tabindex` : on ne met pas une étape de
    //  tabulation sur une image qui n'ouvre rien.
    dedans.push(
      infobulle === null
        ? '<span class="wm-labo__vignette">'
        : '<span class="wm-labo__vignette" tabindex="0">',
      `<img class="wm-labo__sprite" src="${echapper(adresse)}" ` +
        `alt="${echapper(r.espece)}" loading="lazy" width="96" height="96">`,
    );
    if (infobulle !== null) dedans.push(infobulle);
    dedans.push("</span>");
  }

  dedans.push(
    '<div class="wm-labo__dit">',
    //  L'ANNONCE D'ABORD. Elle ne nomme plus le pokémon — le rang
    //  d'en dessous s'en charge — donc elle porte un pronom accordé.
    `<p class="wm-labo__bravo">Félicitations, ${pronom(r.sexe)} rejoint ` +
      `${destination(r.ou)} !</p>`,
    //  LE RANG D'IDENTITÉ : « Lilia ♂ Niv. 5 », sur une seule ligne.
    //
    //  L'ESPACE EST DANS LE HTML, PAS DANS LE CSS : sans feuille de
    //  style, `join(" ")` donne « Lilia ♂ Niv. 5 » et pas
    //  « Lilia♂Niv. 5 ». C'est la leçon de `bilan.ts`, 7 décembre.
    `<p class="wm-labo__identite">${rangDIdentite(r).join(" ")}</p>`,
    `<p class="wm-labo__venu">Depuis ton ${echapper(r.fossile)}.</p>`,
  );
  //  LA RAISON NE S'ÉCRIT QUE QUAND IL Y EN A UNE. « Ton équipe était
  //  pleine » est la réponse à la question que le joueur se pose en
  //  lisant « rejoint tes boîtes » — et il ne se la pose pas quand le
  //  pokémon est dans son équipe.
  if (r.ou !== "equipe") {
    //  ── ET ON DIT LAQUELLE (16 décembre) ──────────────────────────
    //
    //  « Si mon équipe était pleine, alors il est allé dans quelle
    //  boîte ? » La phrase disait le POURQUOI et jamais le OÙ, ce qui
    //  laisse le joueur ouvrir quinze boîtes pour trouver.
    //
    //  SANS LE NUMÉRO, ON NE L'INVENTE PAS. Les verdicts d'avant la
    //  0124 n'en ont pas, et une annonce rejouée les relit tels quels :
    //  mieux vaut la phrase courte qu'un « boîte 1 » qui serait faux.
    dedans.push(
      typeof r.boite === "number" && r.boite > 0
        ? `<p class="wm-labo__suite">Ton équipe était pleine : ` +
          `tu le retrouveras dans ta boîte ${r.boite}.</p>`
        : '<p class="wm-labo__suite">Ton équipe était pleine.</p>',
    );
  }
  dedans.push("</div>", "</div>");
  return dedans;
}

/** Le bloc d'un fossile refusé, en paragraphes.
 *
 *  `blocDeRefus` rend trois lignes : ce que le laboratoire n'a pas pu
 *  faire, le détail que la base a écrit, et le rappel que rien n'est
 *  perdu. Trois phrases, trois paragraphes. */
export function blocRefuseMontre(
  fossile: string,
  detail: string,
): readonly string[] {
  const [titre, ...reste] = blocDeRefus(fossile, detail);
  return [
    '<div class="wm-labo__refus">',
    `<p class="wm-labo__quoi">${echapper(titre)}</p>`,
    ...reste.map((l) => `<p class="wm-labo__suite">${echapper(l)}</p>`),
    "</div>",
  ];
}

/** L'encadré entier : un surtitre, puis un bloc par demande du panier.
 *
 *  L'ORDRE EST CELUI QU'ON REÇOIT, donc celui des rangs — c'est
 *  `rendre-les-fossiles.ts` qui trie, et pour la raison que
 *  `redigerLeBilanDuLaboratoire` explique : le joueur relit sa demande
 *  à côté de la réponse. */
export function redigerLEncadreDuLaboratoire(
  blocs: readonly (readonly string[])[],
): string {
  return enveloppe("laboratoire", [
    //  LE SURTITRE DIT DE QUEL MESSAGE IL S'AGIT, et c'est la seule
    //  chose qu'on cherche en remontant un sujet de dix messages.
    //  Même mot que le bouton du joueur et que le titre de l'annonce.
    '<p class="wm-combat__surtitre">Laboratoire</p>',
    ...blocs.flat(),
  ]);
}

/** Le message complet : la tête d'annonce et l'encadré.
 *
 *  PAS DE CODE. Le bilan, lui, en écrit un — les deux rédacteurs n'ont
 *  donc plus la même signature, et c'est voulu. */
export function redigerLeMessageDuLaboratoire(
  entete: readonly string[],
  blocs: readonly (readonly string[])[],
): string {
  /*  ── LE CODE NE S'AFFICHE PLUS (16 décembre) ──────────────────

      « Le sprite est déformé, il est pixellisé et n'affiche pas le
      code stp. »

      J'AI LU CETTE PHRASE À L'ENVERS. « N'affiche pas le code » est un
      impératif — elle demandait de le RETIRER —, et j'ai compris une
      constatation : « il n'affiche pas le code ». J'ai donc passé une
      demi-heure à mesurer qu'il s'affichait bel et bien, puis je lui ai
      ajouté un cadre pour qu'on le voie mieux. L'exact contraire.

      LE FILET DE REPRISE N'EST PAS CE PARAGRAPHE, et c'est ce qui rend
      le retrait sans danger : l'adaptateur de publication pose un
      marqueur caché `[[WM:…:CODE]]` dans le message, et c'est LUI que
      `messagePortantUnMarqueur` retrouve après une coupure pour ne pas
      publier deux fois. Le paragraphe visible n'était qu'une copie de
      ce que le marqueur dit déjà.

      ET LE PARAMÈTRE PART AVEC. J'avais d'abord écrit qu'il restait,
      « parce que `repondre` en a besoin pour le marqueur » — c'est
      faux : `repondre` reçoit le code par son propre argument, pas par
      celui-ci. Un paramètre qu'on garde par symétrie avec le bilan est
      un paramètre qui ment, et `deno lint` le dit avant moi. */
  return joindre([
    ...entete,
    redigerLEncadreDuLaboratoire(blocs),
  ]);
}
