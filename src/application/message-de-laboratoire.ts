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
//  LA PHRASE RESTE LA PHRASE. C'est tout l'enjeu : `resurrection.ts`
//  garde les mots, ce fichier ne fait que les disposer. Un lecteur
//  sans CSS lit les mêmes phrases dans le même ordre — un `<div>` et
//  des `<p>` ne cachent rien.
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
import { blocDeRefus, blocDeResurrection, type Resurrection } from "./resurrection.ts";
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
  if (talent === "" && types.length === 0 && !sexeConnu) return null;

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

/** Le bloc d'un pokémon réveillé : le sprite à gauche, les deux phrases
 *  à droite.
 *
 *  LES DEUX PHRASES SONT CELLES DE `blocDeResurrection`, dans l'ordre
 *  où il les rend. La première nomme le fossile, l'espèce, le niveau et
 *  les traits ; la seconde dit où le pokémon est allé. On ne les coupe
 *  pas, on ne les reformule pas : on les met dans deux paragraphes. */
export function blocMontre(r: ReveilAMontrer, racine: string): readonly string[] {
  const [quoi, suite] = blocDeResurrection(r);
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
    `<p class="wm-labo__quoi">${echapper(quoi)}</p>`,
    `<p class="wm-labo__suite">${echapper(suite)}</p>`,
    "</div>",
    "</div>",
  );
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

/** Le message complet : la tête d'annonce, l'encadré, le code.
 *
 *  LE CODE RESTE EN TOUTES LETTRES, hors de l'encadré, comme sur le
 *  reçu et le bilan : un joueur qui conteste doit pouvoir le recopier,
 *  et ce n'est pas une décoration de carte. */
export function redigerLeMessageDuLaboratoire(
  entete: readonly string[],
  blocs: readonly (readonly string[])[],
  code: string,
): string {
  return joindre([
    ...entete,
    redigerLEncadreDuLaboratoire(blocs),
    `<p class="wm-labo__code">CODE : ${echapper(code)}</p>`,
  ]);
}
