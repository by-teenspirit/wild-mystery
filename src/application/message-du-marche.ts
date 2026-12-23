// ════════════════════════════════════════════════════════════════════
//  src/application/message-du-marche.ts
//
//  Ce que le Maître du Jeu écrit au marché : un reçu quand un Pokémon a
//  changé de mains, une raison quand ça n'a pas pu se faire.
//
//  ── IL NE PARLE QUE QUAND IL S'EST PASSÉ QUELQUE CHOSE ──────────────
//
//  Une annonce, une proposition, un « non merci » : la page les montre
//  déjà, et un accusé par message noierait le sujet.
//
//  LES CLASSES `wm-depot__*` sont celles de l'encart de la pension : un
//  Pokémon sur une ligne, sprite, nom, niveau. Pas de second dessin.
// ════════════════════════════════════════════════════════════════════

import { annoncer } from "./annonce.ts";
import { echapper, enveloppe, joindre } from "./fiche-de-combat.ts";
import type { CarteDuMarche, PlaceDArrivee, VerdictDuMarche } from "./ports.ts";
import { adresseDuSpriteFige } from "./sprite.ts";

type Refus = Extract<VerdictDuMarche, { etat: "refus" }>;
type Conclu = Extract<VerdictDuMarche, { etat: "vendu" | "donne" | "echange" }>;

const argent = (n: number): string => `${n.toLocaleString("fr-FR")} ₽`;

export const nomDe = (c: CarteDuMarche): string => c.surnom ?? c.espece;

function ligne(c: CarteDuMarche, vers: string, racine: string): string {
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
    `<span class="wm-depot__apres">${echapper(vers)}</span>`,
    "</li>",
  ].join("");
}

const place = (p: PlaceDArrivee): string => p.equipe ? "dans l'équipe" : `boîte ${p.boite}`;

/** Le reçu. La mention va à celui qui n'a PAS posté le dernier message :
 *  c'est lui qui ne sait pas encore. Voir `aPrevenir`. */
export function redigerLeRecuDuMarche(v: Conclu, racine: string): string {
  if (v.etat === "echange") {
    return joindre([
      ...annoncer("marche", `${echapper(v.de)} a accepté : l'échange est fait.`),
      enveloppe("marche", [
        '<div class="wm-depot"><ul class="wm-depot__liste">',
        ligne(v.carte, `chez ${v.a}, ${place(v.ou)}`, racine),
        ligne(v.carteRecue, `chez ${v.de}, ${place(v.ouRecue)}`, racine),
        "</ul></div>",
        '<p class="wm-combat__appel">Surnoms, niveaux et attaques les suivent.</p>',
      ]),
    ]);
  }
  const vendu = v.etat === "vendu";
  return joindre([
    ...annoncer(
      "marche",
      vendu
        ? `${echapper(v.a)} t'achète ${echapper(nomDe(v.carte))}.`
        : `${echapper(v.a)} adopte ${echapper(nomDe(v.carte))}.`,
    ),
    enveloppe("marche", [
      '<div class="wm-depot"><ul class="wm-depot__liste">',
      ligne(v.carte, `chez ${v.a}, boîte ${v.boite}`, racine),
      "</ul></div>",
      vendu
        ? `<p class="wm-combat__recit">${echapper(v.a)} paie ${argent(v.prix)}, ${
          echapper(v.de)
        } les reçoit.</p>`
        : "",
    ]),
  ]);
}

/** Celui que le reçu doit prévenir. */
export function aPrevenir(v: Conclu): string {
  return v.etat === "echange" ? v.a : v.de;
}

/** Pourquoi ça n'a pas pu se faire. LA PHRASE SUIT LE NOM DU JOUEUR :
 *  « @Jake, … ». */
export function phraseDuRefus(r: Refus): string {
  const nom = r.carte === null ? "ce Pokémon" : nomDe(r.carte);
  switch (r.motif) {
    case "DERNIER":
      return `${nom} est ton dernier Pokémon : un dresseur ne peut pas se séparer du dernier. ` +
        "Attrapes-en un autre, puis reviens.";
    case "OBSCUR":
      return `${nom} est un Pokémon Obscur : il ne se vend ni ne s'échange.`;
    case "EN_PENSION":
      return `${nom} est en pension : reprends-le d'abord.`;
    case "EN_COMBAT":
      return `${nom} est en plein combat : attends la fin.`;
    case "AU_MARCHE":
      return `${nom} est déjà au marché : retire son annonce d'abord.`;
    case "PAS_LE_TIEN":
      return "ce Pokémon n'est pas à toi, ou ne l'est plus.";
    case "PRIX":
      return "il manque un prix à cette vente.";
    case "ANNONCE_CLOSE":
      return "cette annonce n'est plus ouverte.";
    case "C_EST_LA_TIENNE":
      return "c'est ta propre annonce.";
    case "PAS_UN_ECHANGE":
    case "C_EST_UN_ECHANGE":
      return "cette annonce ne se répond pas comme ça : repasse par son bouton.";
    case "ARGENT_INSUFFISANT":
      return r.prix === null || r.solde === null
        ? "tu n'as pas assez de pokédollars."
        : `il te manque ${argent(r.prix - r.solde)} : il coûte ${argent(r.prix)} et tu as ${
          argent(r.solde)
        }.`;
    case "BOITES_PLEINES":
      return "tes boîtes sont pleines : libère une case.";
    case "INDISPONIBLE":
      return `${nom} n'est pas disponible pour l'instant. L'annonce reste ouverte, réessaie plus tard.`;
    case "PLUS_PROPOSABLE":
      return `${nom} ne peut plus être échangé : la proposition est tombée. Ton annonce reste ouverte.`;
    case "PROPOSITION_INCONNUE":
      return "cette proposition est introuvable.";
    case "PAS_TON_ANNONCE":
      return "cette annonce n'est pas la tienne.";
    case "DEJA_REPONDU":
      return "tu as déjà répondu à cette proposition.";
    case "COMPTE_NON_LIE":
      return "ce compte du forum n'est rattaché à aucun personnage du jeu. Demande au staff.";
    case "ILLISIBLE":
      return "ce message est abîmé et je n'arrive pas à le lire. Recommence depuis le tableau.";
    default:
      return `ça n'a pas pu se faire (${r.motif}). Préviens le staff.`;
  }
}

export function redigerLeRefusDuMarche(r: Refus): string {
  return joindre([
    ...annoncer("marche", echapper(phraseDuRefus(r))),
    enveloppe("marche", [
      '<p class="wm-combat__recit">Rien n\'a bougé : ni Pokémon, ni pokédollars.</p>',
    ]),
  ]);
}
