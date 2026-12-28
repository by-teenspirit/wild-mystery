// ════════════════════════════════════════════════════════════════════
//  src/application/message-de-fouille.ts
//
//  Le message que le Maître du Jeu poste sous celui du joueur quand
//  une fouille est résolue.
//
//  « La fouille ne fonctionne pas » — 3 décembre, sur /t1020.
//
//  ── ELLE FONCTIONNAIT, ET ELLE NE DISAIT RIEN ───────────────────────
//
//  Le message 15756 a bien été lu. Son tirage, rejoué à l'identique —
//  la graine est le numéro du message —, rend « un morceau de Fossile
//  Plaque ». Mais rien n'était posté : le gain partait en ligne de
//  registre, et une ligne de registre ne se voit qu'au bilan, à la
//  clôture du sujet. Entre les deux, le joueur clique, poste, et
//  l'écran reste muet.
//
//  La recherche poste sa carte tout de suite, le combat aussi. La
//  fouille était la seule des trois à se taire — et comme une fouille
//  sur cinq est bredouille, « muet » et « cassé » se ressemblaient
//  beaucoup. Elle l'a lu comme une panne, et elle avait raison de le
//  lire comme ça.
//
//  ── CE QUE LE MESSAGE DIT, ET CE QU'IL NE PROMET PAS ────────────────
//
//  Il dit ce qui a été trouvé. Il NE DIT PAS que c'est déjà dans le
//  sac, parce que ça ne l'est pas : le registre est appliqué à la
//  clôture, et c'est le bilan qui crédite. Une phrase le rappelle, une
//  seule, en pied de message — la même pour les quatre issues qui
//  donnent quelque chose.
//
//  ── LA BREDOUILLE EST UN RÉSULTAT, PAS UNE PANNE ────────────────────
//
//  Elle a son message, comme les autres. C'est tout l'objet de ce
//  fichier : vingt pour cent des fouilles ne trouvent rien, et il faut
//  que ça se voie, sinon on ne distingue plus « rien trouvé » de
//  « rien n'a marché ».
//
//  ── LE MARQUEUR N'EST PAS ICI ───────────────────────────────────────
//
//  L'adaptateur Forumactif le pose. Ce fichier ne connaît pas le
//  forum : il ne sait pas qu'il existe un marqueur, et c'est ce qui
//  permet de le tester sans réseau.
// ════════════════════════════════════════════════════════════════════

import type { FouilleEnAttente } from "./ports.ts";
import { NOM_DE_REGION } from "../domaine/breche.ts";
import { echapper, enveloppe, joindre } from "./fiche-de-combat.ts";
import { annoncer } from "./annonce.ts";
import type { AdresseDUnObjet } from "./vignette-objet.ts";

/** Les Pokédollars, écrits comme partout ailleurs : espace insécable
 *  fine avant le symbole, et pas de séparateur de milliers en dessous
 *  de dix mille — c'est `bilan.ts` qui a fixé la forme. */
function pokedollars(n: number): string {
  return `${n.toLocaleString("fr-FR").replace(/ | /g, " ")} ₽`;
}

/** « un » ou « une », pour un nom d'objet.
 *
 *  ON NE DEVINE PAS LE GENRE D'UN NOM FRANÇAIS, et on n'en a pas
 *  besoin : les quatre familles qu'une fouille donne sont nommées dans
 *  `data/objets.json` et `data/fossiles.json`, et le message dit
 *  « Tu trouves : <nom> ». Deux-points plutôt qu'un article, c'est la
 *  seule façon honnête de ne pas écrire « un Potion ». */
function trouvaille(nom: string): string {
  return `Tu trouves : ${echapper(nom)}.`;
}

/** La vignette de ce qui a été trouvé, ou rien du tout.
 *
 *  « Affiche les sprites de ce qu'on trouve au sol » — 11 décembre.
 *
 *  ── RIEN PLUTÔT QU'UNE IMAGE CASSÉE ─────────────────────────────────
 *
 *  Le composeur rend `null` quand il ne sait pas où vit l'image : un
 *  objet absent du catalogue, un fichier qui n'a pas répondu, une base
 *  de données d'avant la 0095 qui ne rend pas l'identifiant. On n'écrit
 *  alors pas de balise. Le raisonnement est celui de
 *  `vignette-objet.ts` : poser l'adresse et compter sur `onerror`
 *  coûterait une requête ratée par message, chez chaque lecteur, plus
 *  un clignotement.
 *
 *  CE FICHIER NE SAIT PAS QU'IL Y A DEUX SOURCES. Les objets du
 *  catalogue viennent de PokéAPI, les fossiles du dépôt ; le choix
 *  appartient au composeur, et ce qui arrive ici est une adresse ou
 *  rien. C'est la même frontière que le marqueur, qui n'est pas ici
 *  non plus.
 *
 *  `alt=""` ET UN TEXTE QUI RESTE. Le nom de l'objet est déjà écrit
 *  juste à côté, en toutes lettres. Le répéter dans l'`alt` le ferait
 *  dire deux fois par un lecteur d'écran ; l'image est une illustration,
 *  pas une information. */
/** Le butin en bandeau : l'écrin à gauche, ce qu'on en dit à droite.
 *
 *  ── CE QUI A CHANGÉ LE 17 DÉCEMBRE ────────────────────────────────
 *
 *  « Ce serait bien d'avoir une image même si c'est des pokédollars »,
 *  puis « je verrais bien l'image à gauche dans un encadré sable foncé
 *  et carré arrondi ».
 *
 *  LE VRAI DÉFAUT N'ÉTAIT PAS L'IMAGE MANQUANTE, C'ÉTAIT DEUX FORMES.
 *  Une fouille à objet posait sa vignette au centre et une fouille à
 *  pokédollars n'avait rien : la même action rendait deux mises en
 *  page, et la seconde avait l'air ratée à côté de la première. Les
 *  quatre issues qui rapportent quelque chose passent maintenant par
 *  ici, et c'est le contenu de l'écrin qui change.
 *
 *  SANS ADRESSE, PAS D'ÉCRIN VIDE : les lignes de texte sont rendues
 *  seules. Un cadre sable autour de rien se lirait comme une image qui
 *  n'a pas chargé — c'est exactement ce que la case vide des fossiles
 *  faisait avant qu'on la reprenne hier. */
function butin(
  adresse: string | null,
  lignes: readonly string[],
): readonly string[] {
  if (adresse === null) return lignes;
  return [
    '<div class="wm-combat__butin">',
    '<div class="wm-combat__ecrin">',
    `<img src="${echapper(adresse)}" alt="" loading="lazy" width="48" height="48">`,
    "</div>",
    '<div class="wm-combat__dit">',
    ...lignes,
    "</div>",
    "</div>",
  ];
}

function adresseDuButin(
  objetId: number | null | undefined,
  adresseDe: AdresseDUnObjet | null,
): string | null {
  return adresseDe === null ? null : adresseDe(objetId);
}

const RAPPEL =
  "Le gain est inscrit au registre ; il arrive dans ton sac à la clôture du sujet.";

/*  ── LA PHRASE D'ANNONCE, DANS SES MOTS ───────────────────────────
    « @Jake Dalziel, malheureusement tu es revenu bredouille. » et
    « @Jake Dalziel, tu as trouvé quelque chose au sol ! » — 3
    décembre. Deux phrases pour cinq issues : le quoi est l'affaire de
    l'encadré juste dessous, la phrase dit seulement si la fouille a
    donné quelque chose. */
const BREDOUILLE = "malheureusement tu es revenu bredouille.";
const TROUVE = "tu as trouvé quelque chose au sol !";

/** Le message d'une fouille. */
export function redigerLaFouille(
  f: FouilleEnAttente,
  adresseDe: AdresseDUnObjet | null = null,
  adressePokedollars: string | null = null,
  /** L'image de l'œuf, dessinée pour ce forum (`img/fouille/oeuf.svg`).
   *  `null` quand la racine n'est pas connue : le message tient debout
   *  sans, comme pour les pokédollars. */
  adresseDeLOeuf: string | null = null,
): string {
  const region = f.region ? NOM_DE_REGION[f.region] : null;
  const zone = region === null ? echapper(f.zone) : `la brèche vers ${region}`;
  const dedans: string[] = [
    '<p class="wm-combat__surtitre">Fouille</p>',
  ];

  switch (f.issue) {
    case "bredouille":
      dedans.push(
        `<p class="wm-combat__titre">Tu fouilles ${zone} et ne trouves rien.</p>`,
        region === null
          ? '<p class="wm-combat__appel">Rien de perdu : la zone se refouille au ' +
            "message suivant.</p>"
          : '<p class="wm-combat__appel">Cette fois, rien n\'a traversé.</p>',
      );
      return joindre([
        ...annoncer("fouille", BREDOUILLE),
        enveloppe("fouille", dedans),
      ]);

    case "pokedollars":
      //  LE MONTANT QUITTE LE TITRE pour descendre à la place où les
      //  autres issues disent ce qu'elles ont donné. Le laisser en
      //  haut ET en bas le ferait lire deux fois.
      dedans.push(
        ...butin(adressePokedollars, [
          `<p class="wm-combat__titre">Tu fouilles ${zone}.</p>`,
          `<p class="wm-combat__recit">Tu trouves ${pokedollars(f.montant ?? 0)}.</p>`,
        ]),
      );
      //  SANS PIÈCE, LA PHRASE D'AVANT. `butin` rend les deux lignes
      //  nues quand il n'a pas d'adresse, et « Tu fouilles la zone. »
      //  seule ne dit pas ce qu'on a trouvé.
      if (adressePokedollars === null) {
        dedans.length = 1;
        dedans.push(
          `<p class="wm-combat__titre">Tu fouilles ${zone} et trouves ` +
            `${pokedollars(f.montant ?? 0)}.</p>`,
        );
      }
      break;

    case "objet":
      dedans.push(
        ...butin(adresseDuButin(f.objetId, adresseDe), [
          `<p class="wm-combat__titre">Tu fouilles ${zone}.</p>`,
          `<p class="wm-combat__recit">${trouvaille(f.objet ?? "un objet")}</p>`,
        ]),
      );
      break;

    case "morceau":
      dedans.push(
        ...butin(adresseDuButin(f.objetId, adresseDe), [
          `<p class="wm-combat__titre">Tu fouilles ${zone}.</p>`,
          `<p class="wm-combat__recit">${trouvaille(f.objet ?? "un morceau de fossile")}</p>`,
          //  TROIS MORCEAUX FONT UN FOSSILE, et c'est une règle du jeu
          //  qu'on ne peut pas deviner en regardant l'objet.
          '<p class="wm-combat__recit">Trois morceaux d\'un même fossile en font ' +
          "un entier.</p>",
        ]),
      );
      break;

    case "oeuf":
      /*  ── CE QU'ON NE DIT PAS ENCORE ─────────────────────────────

          Ni l'espèce, ni le sexe, ni rien : tout ça se tire à
          L'ÉCLOSION, des semaines plus tard. Un message de fouille qui
          annoncerait « tu trouves un œuf de Pikachu » enlèverait tout
          l'intérêt de l'apporter chez Aulne.

          CE QU'ON DIT, C'EST OÙ ALLER. Un objet qu'on ramasse sans
          savoir quoi en faire reste au fond du sac.  */
      dedans.push(
        ...butin(adresseDeLOeuf, [
          `<p class="wm-combat__titre">Tu fouilles ${zone}.</p>`,
          '<p class="wm-combat__recit">Tu trouves <b>un œuf</b>.</p>',
          region === null
            ? '<p class="wm-combat__recit">Personne ne sait ce qu\'il y a dedans — ' +
              "mais il vient d'ici, et ça finira par se voir.</p>"
            : `<p class="wm-combat__recit">Il ne vient pas de Rhode : un Pokémon ` +
              `de la région ${region} grandit à l'intérieur.</p>`,
        ]),
      );
      dedans.push(
        '<p class="wm-combat__appel">Porte-le à la pension d\'Aulne pour le ' +
          "faire éclore. Un œuf par semaine.</p>",
      );
      break;

    case "fossile":
      dedans.push(
        ...butin(adresseDuButin(f.objetId, adresseDe), [
          `<p class="wm-combat__titre">Tu fouilles ${zone} et déterres un ` +
          "fossile entier.</p>",
          `<p class="wm-combat__recit">${trouvaille(f.objet ?? "un fossile")}</p>`,
        ]),
      );
      //  L'ESPÈCE, QUAND LA BASE LA CONNAÎT. Elle vient de
      //  `fossile_espece` ; sans elle, pas de phrase inventée.
      if (f.espece !== null && f.espece !== undefined && f.espece !== "") {
        dedans.push(
          `<p class="wm-combat__recit">Le laboratoire peut en tirer un ` +
            `${echapper(f.espece)}.</p>`,
        );
      }
      break;
  }

  dedans.push(`<p class="wm-combat__appel">${RAPPEL}</p>`);
  return joindre([
    ...annoncer("fouille", TROUVE),
    enveloppe("fouille", dedans),
  ]);
}

/** Exporté pour le harnais et les tests : la liste des issues que ce
 *  fichier sait écrire. Si la base en rend une autre, l'adaptateur
 *  lève — mieux vaut une fouille qui reste en file qu'un message vide
 *  posté dans un sujet. */
export const ISSUES = [
  "bredouille",
  "pokedollars",
  "objet",
  "morceau",
  "fossile",
  "oeuf",
] as const;

export type Issue = typeof ISSUES[number];

export { joindre };
