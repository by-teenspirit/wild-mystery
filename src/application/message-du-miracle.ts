// ════════════════════════════════════════════════════════════════════
//  src/application/message-du-miracle.ts
//
//  Ce que le Maître du Jeu répond à une demande d'échange miracle : qui
//  est parti, qui arrive, et quand revenir. Ou pourquoi rien n'a bougé.
//
//  « le MJ passe après notre demande » — il répond À CHAQUE demande,
//  refus compris : c'est la seule trace qu'elle a été lue.
//
//  LES CLASSES `wm-depot__*` sont celles de l'encart de la pension et du
//  marché : un Pokémon sur une ligne, sprite, nom, niveau.
// ════════════════════════════════════════════════════════════════════

import { annoncer } from "./annonce.ts";
import { echapper, enveloppe, joindre } from "./fiche-de-combat.ts";
import type { CarteDuMarche, PlaceDArrivee, VerdictDuMiracle } from "./ports.ts";
import { adresseDuSpriteFige } from "./sprite.ts";

type Refus = Extract<VerdictDuMiracle, { etat: "refus" }>;

const nomDe = (c: CarteDuMarche): string => c.surnom ?? c.espece;

/** « le 8 janvier », à l'heure de Rhode. LE JOUR SEUL : l'heure exacte
 *  dépend du passage de la relève, et la donner promettrait une
 *  précision qu'on n'a pas. */
export function jourDit(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "dans quinze jours";
  return "le " + d.toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "long",
    timeZone: "Europe/Paris",
  });
}

function ligne(c: CarteDuMarche, apres: string, racine: string): string {
  const sprite = adresseDuSpriteFige(racine, c.especeId);
  return [
    '<li class="wm-depot__un">',
    sprite === null
      ? ""
      : `<img class="wm-depot__sprite" src="${
        echapper(sprite)
      }" alt="" loading="lazy" width="36" height="36">`,
    `<b class="wm-depot__nom">${echapper(nomDe(c))}</b>`,
    `<span class="wm-depot__pastille">Niv. ${c.niveau}</span>`,
    `<span class="wm-depot__apres">${echapper(apres)}</span>`,
    "</li>",
  ].join("");
}

const place = (p: PlaceDArrivee): string => p.equipe ? "dans ton équipe" : `boîte ${p.boite}`;

/** La réponse à une demande. */
export function redigerLaReponseDuMiracle(v: VerdictDuMiracle, racine: string): string {
  if (v.etat === "refus") {
    return joindre([
      ...annoncer("miracle", echapper(phraseDuRefus(v))),
      enveloppe("miracle", [
        '<p class="wm-combat__recit">Rien n\'a bougé : ton Pokémon est toujours là.</p>',
      ]),
    ]);
  }
  return joindre([
    ...annoncer(
      "miracle",
      echapper(`${nomDe(v.donne)} est parti, et quelqu'un arrive à sa place.`),
    ),
    enveloppe("miracle", [
      '<div class="wm-depot"><ul class="wm-depot__liste">',
      ligne(v.donne, "est parti", racine),
      ligne(v.recu, place(v.ou), racine),
      "</ul></div>",
      ...(v.recu.chromatique
        ? ['<p class="wm-combat__recit">Il est <b>chromatique</b>.</p>']
        : []),
      `<p class="wm-combat__appel">Prochain échange miracle possible ${
        echapper(jourDit(v.prochain))
      }.</p>`,
    ]),
  ]);
}

/** Pourquoi ça n'a pas pu se faire. LA PHRASE SUIT LE NOM DU JOUEUR :
 *  « @Jake, … ». */
export function phraseDuRefus(r: Refus): string {
  const nom = r.carte === null ? "ce Pokémon" : nomDe(r.carte);
  switch (r.motif) {
    case "TROP_TOT":
      return r.prochain === null
        ? "un échange miracle tous les quinze jours : reviens plus tard."
        : `un échange miracle tous les quinze jours : reviens ${jourDit(r.prochain)}.`;
    case "DERNIER":
      return `${nom} est ton dernier Pokémon : un dresseur ne peut pas se séparer du dernier.`;
    case "OBSCUR":
      return `${nom} est un Pokémon Obscur : il ne s'échange pas.`;
    case "EN_PENSION":
      return `${nom} est en pension : reprends-le d'abord.`;
    case "EN_COMBAT":
      return `${nom} est en plein combat : attends la fin.`;
    case "AU_MARCHE":
      return `${nom} est annoncé au marché : retire son annonce d'abord.`;
    case "PAS_LE_TIEN":
      return "ce Pokémon n'est pas à toi, ou ne l'est plus.";
    case "COMPTE_NON_LIE":
      return "ce compte du forum n'est rattaché à aucun personnage du jeu. Demande au staff.";
    case "ILLISIBLE":
      return "ce message est abîmé et je n'arrive pas à le lire. Recommence depuis le bouton.";
    default:
      return `ça n'a pas pu se faire (${r.motif}). Préviens le staff.`;
  }
}
