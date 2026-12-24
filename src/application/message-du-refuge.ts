// ════════════════════════════════════════════════════════════════════
//  src/application/message-du-refuge.ts
//
//  Ce que le Maître du Jeu dit au refuge (t215) : chaque mois, qui sont
//  les nouveaux pensionnaires ; à chaque demande, qui part avec qui, ou
//  pourquoi pas.
//
//  « le MJ doit passer pour valider » — il répond À CHAQUE demande,
//  refus compris : c'est la seule trace qu'elle a été lue.
//
//  LES CLASSES `wm-depot__*` sont celles de la pension, du marché et de
//  l'échange miracle : un Pokémon sur une ligne, sprite, nom, niveau.
// ════════════════════════════════════════════════════════════════════

import { moisDit } from "../domaine/refuge.ts";
import { annoncer } from "./annonce.ts";
import { echapper, enveloppe, joindre } from "./fiche-de-combat.ts";
import type { CarteDuMarche, OffreDuRefuge, PlaceDArrivee, VerdictDuRefuge } from "./ports.ts";
import { adresseDuSpriteFige } from "./sprite.ts";

type Refus = Extract<VerdictDuRefuge, { etat: "refus" }>;

const ruban = (n: number): string => `${n.toLocaleString("fr-FR")} ₽`;

function ligne(
  c: { especeId: number; nom: string; niveau: number },
  apres: string,
  racine: string,
): string {
  const sprite = adresseDuSpriteFige(racine, c.especeId);
  return [
    '<li class="wm-depot__un">',
    sprite === null
      ? ""
      : `<img class="wm-depot__sprite" src="${
        echapper(sprite)
      }" alt="" loading="lazy" width="36" height="36">`,
    `<b class="wm-depot__nom">${echapper(c.nom)}</b>`,
    `<span class="wm-depot__pastille">Niv. ${c.niveau}</span>`,
    apres === "" ? "" : `<span class="wm-depot__apres">${echapper(apres)}</span>`,
    "</li>",
  ].join("");
}

/** Les nouveaux pensionnaires du mois, palier par palier. */
export function redigerLesPensionnaires(
  mois: string,
  offres: readonly OffreDuRefuge[],
  racine: string,
): string {
  const paliers = [1, 2, 3].map((p) => offres.filter((o) => o.palier === p))
    .filter((l) => l.length > 0);
  return joindre([
    ...annoncer(
      "refuge",
      echapper(`les pensionnaires de ${moisDit(mois)} sont arrivés au refuge.`),
    ),
    enveloppe("refuge", [
      //  UN ÉCRIN PAR PALIER, SON PRIX EN SURTITRE, LES HUIT EN CARTES :
      //  « tu peux améliorer le post du MJ quand il annonce les
      //  pensionnaires ? » — 24 décembre. Trois listes de huit lignes
      //  faisaient trois écrans de téléphone ; en cartes, un seul.
      ...paliers.flatMap((l) => [
        '<div class="wm-depot wm-depot--pensionnaires">',
        `<p class="wm-depot__surtitre">Palier ${l[0].palier} · ${ruban(l[0].prix)}</p>`,
        '<ul class="wm-depot__liste">',
        ...l.map((o) =>
          ligne({ especeId: o.especeId, nom: o.espece, niveau: o.niveau }, "", racine)
        ),
        "</ul></div>",
      ]),
      '<p class="wm-combat__appel">Une adoption par personnage ce mois-ci : le premier qui demande l\'a.</p>',
    ]),
  ]);
}

const place = (p: PlaceDArrivee): string => p.equipe ? "dans ton équipe" : `boîte ${p.boite}`;
const nomDe = (c: CarteDuMarche): string => c.surnom ?? c.espece;

/** La réponse à une demande d'adoption. */
export function redigerLaReponseDuRefuge(v: VerdictDuRefuge, racine: string): string {
  if (v.etat === "refus") {
    return joindre([
      ...annoncer("refuge", echapper(phraseDuRefus(v))),
      enveloppe("refuge", [
        '<p class="wm-combat__recit">Rien n\'a été payé.</p>',
      ]),
    ]);
  }
  return joindre([
    ...annoncer("refuge", echapper(`${nomDe(v.recu)} part avec toi.`)),
    enveloppe("refuge", [
      '<div class="wm-depot"><ul class="wm-depot__liste">',
      ligne(
        { especeId: v.recu.especeId, nom: nomDe(v.recu), niveau: v.recu.niveau },
        place(v.ou),
        racine,
      ),
      "</ul></div>",
      ...(v.recu.chromatique
        ? ['<p class="wm-combat__recit">Il est <b>chromatique</b>.</p>']
        : []),
      `<p class="wm-combat__appel">${ruban(v.prix)} payés · il te reste ${ruban(v.solde)}.</p>`,
    ]),
  ]);
}

/** Pourquoi ça n'a pas pu se faire. LA PHRASE SUIT LE NOM DU JOUEUR. */
export function phraseDuRefus(r: Refus): string {
  const nom = r.carte === null ? "ce Pokémon" : r.carte.espece;
  switch (r.motif) {
    case "DEJA_ADOPTE":
      return r.par === null
        ? `${nom} a déjà été adopté.`
        : `${nom} a déjà été adopté par ${r.par}.`;
    case "DEJA_CE_MOIS":
      return "une adoption par mois : reviens le mois prochain.";
    case "TROP_HAUT":
      return `${nom} attend un dresseur du palier ${
        r.carte?.palier ?? "au-dessus"
      } : tu es au palier ${r.palier ?? 1}.`;
    case "PAS_ASSEZ":
      return `${nom} coûte ${ruban(r.carte?.prix ?? 0)}, et tu as ${ruban(r.solde ?? 0)}.`;
    case "MOIS_PASSE":
      return `${nom} était un pensionnaire du mois dernier : choisis parmi ceux de ce mois-ci.`;
    case "PLUS_UNE_PLACE":
      return "ton équipe et toutes tes boîtes sont pleines : fais de la place d'abord.";
    case "OFFRE_INCONNUE":
      return "ce Pokémon n'est pas au refuge. Recommence depuis le bouton.";
    case "COMPTE_NON_LIE":
      return "ce compte du forum n'est rattaché à aucun personnage du jeu. Demande au staff.";
    case "ILLISIBLE":
      return "ce message est abîmé et je n'arrive pas à le lire. Recommence depuis le bouton.";
    default:
      return `ça n'a pas pu se faire (${r.motif}). Préviens le staff.`;
  }
}
