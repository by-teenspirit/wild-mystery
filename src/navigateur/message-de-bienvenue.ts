// ════════════════════════════════════════════════════════════════════
//  src/navigateur/message-de-bienvenue.ts
//  Le message que le staff poste quand il valide une présentation.
//
//  « Tu peux me préparer des messages de validation ? une couleur pour
//  chaque groupe, un encart pour un message spécial, et un gros bloc
//  pour l'aider à le diriger un peu ? » — Callista, 29 décembre 2026.
//
//  LA COULEUR vient des jetons `--wm-groupe-<clé>-…` par une classe :
//  le message suit donc le thème clair ou sombre de qui le lit.
//
//  TOUT TIENT SUR UNE LIGNE : Forumactif change chaque retour en <br>.
// ════════════════════════════════════════════════════════════════════

import type { Groupe } from "./coin-du-staff.ts";
import { blocDeValidation } from "./validation.ts";

const IMAGES = "https://by-teenspirit.github.io/wild-mystery/img/natures/";

/** Ce que chaque groupe change au message. `avantage` est la phrase de
 *  Callista dans `data/groupes.json` ; un essai vérifie qu'elles sont
 *  les mêmes. */
export const ACCUEIL_DU_GROUPE: Readonly<
  Record<Groupe, {
    readonly mascotte: string;
    readonly phrase: string;
    readonly avantage: string;
  }>
> = {
  hardi: {
    mascotte: "keldeo",
    phrase: "Tu rejoins les Hardis, avec Keldeo. On tombe, on se relève et on y retourne.",
    avantage:
      "Si une fouille est bredouille dans le sujet, il peut relancer une fois pour avoir quelque chose.",
  },
  serieux: {
    mascotte: "uxie",
    phrase: "Tu rejoins les Sérieux, avec Créhelf. On vérifie d'abord, on parle ensuite.",
    avantage:
      "À chaque rencontre, la rareté est tirée deux fois et on garde la plus rare : environ 10 % de rares au lieu de 5 %.",
  },
  malin: {
    mascotte: "hoopa",
    phrase:
      "Tu rejoins les Malins, avec Hoopa. Si la porte est fermée, on en trouve une autre.",
    avantage:
      "Avec six types différents dans son équipe, l'expérience versée à la clôture monte de 10 %.",
  },
  doux: {
    mascotte: "shaymin",
    phrase: "Tu rejoins les Doux, avec Shaymin. On ne laisse personne sur le bord du chemin.",
    avantage:
      "Dans un sujet à plusieurs, tout le monde gagne 15 % de pokédollars en plus à la clôture.",
  },
  brave: {
    mascotte: "cresselia",
    phrase: "Tu rejoins les Braves, avec Cresselia. Quand ça chauffe, on se met devant.",
    avantage: "Une fois par sujet, un Pokémon de son équipe mis K.O. tient un tour de plus.",
  },
  jovial: {
    mascotte: "celebi",
    phrase: "Tu rejoins les Joviaux, avec Celebi. S'il y a un chemin, on va voir où il mène.",
    avantage:
      "Ses chances de morceau de fossile passent de 10 à 20 %, et de fossile entier de 0,2 à 0,4 %.",
  },
};

export type Accueil = {
  readonly groupe: Groupe;
  /** Le nom du personnage ; seul le prénom est écrit. */
  readonly nom: string;
  /** Le message spécial du staff. Vide : pas d'encart. */
  readonly mot?: string;
  /** Faux : il n'a pas de Pokémon de départ, donc pas de kit non plus. */
  readonly avecPokemon?: boolean;
};

const echapper = (t: string): string =>
  t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Pas de « : » ni de « % » seul en début de ligne. */
const insecable = (t: string): string => t.replace(/ (?=[:%?!;])/g, "\u00a0");

const lien = (chemin: string, mots: string) => `<a href="${chemin}">${mots}</a>`;

function etapes(avecPokemon: boolean): readonly (readonly [string, string])[] {
  //  SANS LE NOMMER : « on ne recap pas les informations du joueur ».
  //  LE KIT ET LE POKÉMON VONT ENSEMBLE : `valider_le_personnage` ne
  //  donne rien du tout sans Pokémon de départ. On ne promet pas l'un
  //  sans l'autre.
  const kit = avecPokemon
    ? "10 Poké Balls, 10 Potions et 1 000 ₽ t'attendent dans ton sac. Ton Pokémon de départ est déjà dans ton équipe. "
    : "";
  return [
    [
      avecPokemon ? "Regarde ce que tu as reçu" : "Retrouve ta carte dresseur",
      `${kit}Ta carte arrive toute seule dans les ${
        lien("/f45-cartes-dresseur", "cartes dresseur")
      }, et tu entres au ${lien("/h16-repertoire-et-bottins", "répertoire")}.`,
    ],
    [
      "Crée ta fiche de liens",
      `Elle s'écrit dans ton carnet, onglet « Ma fiche de liens ». Va aussi lire ${
        lien("/f78-repertoires-liens-rp", "celles des autres")
      } : c'est là que les histoires commencent.`,
    ],
    [
      "Trouve ton premier RP",
      `Dépose une demande dans ${
        lien("/t311-demander-un-rp", "Demander un RP")
      }, ou lance l'idée dans le salon. Pour choisir l'endroit, il y a la ${
        lien("/t1032-liste-des-zones-rp", "liste des lieux")
      }.`,
    ],
    [
      "Pars à l'aventure",
      `Dans une ${
        lien("/c5-zones-sauvages", "zone sauvage")
      }, tu peux croiser un Pokémon ou fouiller. ${
        lien("/h11-trouver-et-capturer-des-pokemons", "L'annexe 11")
      } te dit comment, et ${
        lien("/h8-progresser-dans-rhode", "l'annexe 08")
      } comment monter de palier.`,
    ],
  ];
}

/** L'ÉTAPE 1, MISE EN AVANT (30 décembre).
 *
 *  « Comment on en parle aussi quand on valide la présentation » : le
 *  carnet n'était qu'un lien dans une phrase, et rien ne disait ni le
 *  mail, ni les spams, ni le quart d'heure. Elle a maintenant son
 *  encadré à la couleur du groupe, les trois gestes et un vrai bouton —
 *  les mêmes mots que l'étape 7 de « Par où commencer » et que la page
 *  « Relier ton carnet ». */
const ETAPE_DU_CARNET = `<div class="wm-bienvenue__etape wm-bienvenue__etape--carnet">` +
  `<span class="wm-bienvenue__numero">1</span><div class="wm-bienvenue__dit">` +
  `<p class="wm-bienvenue__nom">D'abord, relie ton carnet de bord <span class="wm-bienvenue__duree">1 minute</span></p>` +
  `<p>C'est là que vivent ton équipe, ton sac, tes RP et ton Pokédex. Une seule fois, et il s'ouvre sur tous tes personnages.</p>` +
  `<p class="wm-bienvenue__gestes"><span>① Clique sur <b>Mon carnet</b>, en haut de la page.</span>` +
  `<span>② Donne l'adresse e-mail de ton inscription.</span>` +
  `<span>③ Clique sur le lien reçu (regarde dans les spams).</span></p>` +
  `<p class="wm-bienvenue__actions"><a class="wm-bienvenue__bouton" href="/h17-mon-carnet">Relier mon carnet</a>` +
  `<a href="/h1-par-ou-commencer#carnet">Le tuto en images →</a></p></div></div>`;

/** La carte seule, sans le bloc que lit la relève. */
export function messageDeBienvenue(a: Accueil): string {
  const g = ACCUEIL_DU_GROUPE[a.groupe];
  const prenom = a.nom.trim().split(/\s+/)[0] ?? "";
  const mot = (a.mot ?? "").trim();
  const encart = mot === "" ? "" : `<div class="wm-bienvenue__mot">` +
    `<p class="wm-bienvenue__etiquette">Un mot du staff</p>` +
    mot.split(/\n\s*\n/).map((p) => `<p>${echapper(p.trim()).replace(/\s*\n\s*/g, "<br>")}</p>`)
      .join("") +
    `</div>`;
  return `<div class="wm-bienvenue wm-bienvenue--${a.groupe}">` +
    `<div class="wm-bienvenue__tete"><div class="wm-bienvenue__mots">` +
    `<p class="wm-bienvenue__etiquette">Présentation validée</p>` +
    `<p class="wm-bienvenue__titre">Bienvenue à Rhode${
      prenom === "" ? "" : `, ${echapper(prenom)}`
    } !</p>` +
    `<p class="wm-bienvenue__phrase">${insecable(g.phrase)}</p></div>` +
    `<img class="wm-bienvenue__mascotte" src="${IMAGES}${g.mascotte}.png" alt=""></div>` +
    `<p class="wm-bienvenue__avantage"><b>L'avantage du groupe</b> ${
      insecable(g.avantage)
    }</p>` +
    encart +
    `<div class="wm-bienvenue__guide"><p class="wm-bienvenue__sous-titre">Par où commencer</p>` +
    ETAPE_DU_CARNET +
    etapes(a.avecPokemon !== false).map(([titre, texte], i) =>
      `<div class="wm-bienvenue__etape"><span class="wm-bienvenue__numero">${i + 2}</span>` +
      `<div class="wm-bienvenue__dit"><p class="wm-bienvenue__nom">${titre}</p><p>${texte}</p></div></div>`
    ).join("") + `</div>` +
    `<p class="wm-bienvenue__fin">Prends ton temps, rien ne presse. Une question ? ${
      lien("/t997-faq-suggestions", "FAQ &amp; suggestions")
    }. Un souci ou un besoin ? ${lien("/t995-demandes", "Demandes")}.</p></div>`;
}

/** Le message complet, prêt à coller : la carte, puis le bloc de
 *  validation, en clair et en dernier. */
export function messageAPoster(a: Accueil): string {
  return `${messageDeBienvenue(a)}\n${blocDeValidation()}`;
}
