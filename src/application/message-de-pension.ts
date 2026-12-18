// ════════════════════════════════════════════════════════════════════
//  src/application/message-de-pension.ts
//
//  Le message que le Maître du Jeu poste sous celui du joueur quand la
//  pension a fait ce qu'on lui demandait.
//
//  « Le Maître du Jeu doit passer dans la Pension d'Aulne juste après
//  le message d'un joueur simplement pour l'informer que sa demande a
//  bien été prise en compte. Mais la pension l'accepte toute seule. »
//  — 7 décembre 2026.
//
//  ── LES DEUX MOITIÉS DE CETTE PHRASE ────────────────────────────────
//
//  « SIMPLEMENT POUR L'INFORMER » : ce message n'autorise rien, ne
//  valide rien, n'attend rien. Au moment où il se poste, le dépôt est
//  déjà en base et l'horloge tourne déjà. Il accuse réception, et c'est
//  tout son emploi.
//
//  « LA PENSION L'ACCEPTE TOUTE SEULE » : il ne dit donc jamais « le
//  staff va regarder », ni rien qui ferait attendre. La seule attente
//  qui existe est celle d'un gérant qui n'a pas encore pris — et c'est
//  un état de la base, pas du staff.
//
//  ── RIEN N'EST INVENTÉ ICI ──────────────────────────────────────────
//
//  « je veux pas que le texte soit fait par IA ». Tout ce que ce
//  fichier écrit est un CHIFFRE ou un NOM venu de la base : le rythme,
//  le plafond, le tarif, les jours écoulés, les niveaux gagnés, la
//  somme payée, le nom du Pokémon. Pas une phrase de décor, pas une
//  ambiance, pas un adjectif. Si un chiffre manque, la ligne qui le
//  portait ne s'écrit pas — on ne la remplace pas par une tournure.
//
//  C'est la même règle que le gabarit de t1028 : ce qui est écrit
//  décrit des règles qui tournent déjà, et le décor est à elle.
//
//  ── LE MARQUEUR N'EST PAS ICI ───────────────────────────────────────
//
//  L'adaptateur Forumactif le pose. Ce fichier ne connaît pas le
//  forum, et c'est ce qui permet de le tester sans réseau.
// ════════════════════════════════════════════════════════════════════

import type { PensionEnAttente } from "./ports.ts";
import { echapper, enveloppe, joindre } from "./fiche-de-combat.ts";
import { adresseDuSpriteFige } from "./sprite.ts";
import { annoncer } from "./annonce.ts";

/** Les Pokédollars, écrits comme partout ailleurs : espace insécable
 *  fine avant le symbole, et la forme fixée par `bilan.ts`. */
function pokedollars(n: number): string {
  return `${n.toLocaleString("fr-FR").replace(/ | /g, " ")} ₽`;
}

function jours(n: number): string {
  return `${n} jour${n > 1 ? "s" : ""}`;
}

function niveaux(n: number): string {
  return `${n} niveau${n > 1 ? "x" : ""}`;
}

/*  ── LES QUATRE PHRASES D'ANNONCE ──────────────────────────────────
    Elles disent LEQUEL des quatre gestes a été pris en compte, et rien
    de plus : les chiffres sont dans l'encadré juste dessous. */
const PHRASES = {
  confie: "ton dépôt est enregistré.",
  pris: "le séjour commence.",
  rendu: "ton Pokémon est de retour.",
  ouverte: "ta pension est ouverte.",
} as const;

/** Le nom du Pokémon tel qu'on l'écrit : son surnom s'il en a un, sinon
 *  son espèce. La base a déjà fait ce choix (`coalesce`) ; on reprend
 *  l'espèce entre parenthèses seulement quand le surnom la cache. */
function nomDuPokemon(c: PensionEnAttente["charge"]): string {
  const nom = c.pokemon ?? c.espece ?? "";
  if (nom === "") return "";
  if (c.espece === undefined || c.espece === null || c.espece === nom) {
    return echapper(nom);
  }
  return `${echapper(nom)} (${echapper(c.espece)})`;
}

/** Où le séjour se passe, dit par le nom du gérant ou par « Aulne ».
 *
 *  LA PENSION PUBLIQUE EST LA SEULE SANS GÉRANT, et c'est ce qui en
 *  fait le filet : `pension_jours_par_niveau` lui donne dix jours
 *  contre sept chez un joueur. On ne dit donc pas « chez personne ». */
function chez(c: PensionEnAttente["charge"]): string {
  if (c.gerant !== undefined && c.gerant !== null && c.gerant !== "") {
    return `chez ${echapper(c.gerant)}`;
  }
  return c.publique === true ? "à la pension d'Aulne" : "";
}

/** Le bandeau d'un Pokémon : son sprite à gauche, le texte à côté.
 *
 *  ── « ET ON A LA CARD DU POKÉMON QU'ON DÉPOSE » (17 décembre) ───────
 *
 *  Le message de pension était le seul de la famille sans aucune image,
 *  alors que la base envoyait `especeId` depuis la 0108 : c'est le type
 *  de la charge qui ne le déclarait pas.
 *
 *  LES MÊMES CLASSES QUE L'ÉCRIN DE LA FOUILLE, posé le matin même.
 *  Elles ne parlent pas de fouille, elles parlent d'un bandeau — en
 *  créer une deuxième paire ferait deux CSS à tenir d'accord pour un
 *  seul dessin.
 *
 *  SANS SPRITE, PAS D'ÉCRIN VIDE : un cadre autour de rien se lit comme
 *  une image qui n'a pas chargé. C'est la règle tranchée pour la
 *  bredouille, et elle vaut ici — une file d'avant la 0108, une espèce
 *  de test hors Pokédex, une racine de données absente. */
function enEcrin(adresse: string | null, lignes: readonly string[]): readonly string[] {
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

export function redigerLaPension(
  p: PensionEnAttente,
  /** La racine du dépôt, pour le sprite. `null` quand la relève ne la
   *  connaît pas : le message part alors sans image, comme avant. */
  racineDuDepot: string | null = null,
): string {
  const c = p.charge;
  const nom = nomDuPokemon(c);
  const ou = chez(c);
  const dedans: string[] = ['<p class="wm-combat__surtitre">Pension</p>'];
  //  L'OUVERTURE D'UNE PENSION N'A PAS DE POKÉMON — c'est le seul des
  //  quatre gestes qui parle du gérant et pas d'un pensionnaire.
  const sprite = racineDuDepot === null || p.quoi === "ouverte" ||
      c.especeId === undefined || c.especeId === null
    ? null
    : adresseDuSpriteFige(racineDuDepot, c.especeId);

  switch (p.quoi) {
    case "confie": {
      //  ── LE TITRE DIT LE FAIT, PAS L'INTENTION ───────────────────
      //
      //  « est en pension », au présent : à l'instant où ce message
      //  se lit, le Pokémon a quitté l'équipe. Dire « sera déposé »
      //  serait faux d'un passage de relève.
      dedans.push(
        `<p class="wm-combat__titre">${nom === "" ? "Ton Pokémon" : nom} est en pension${
          ou === "" ? "" : ` ${ou}`
        }.</p>`,
      );
      if (c.niveau !== undefined && c.niveau !== null) {
        dedans.push(
          `<p class="wm-combat__recit">Il est parti au niveau ${c.niveau}.</p>`,
        );
      }
      //  LE RYTHME ET LE PLAFOND ENSEMBLE : l'un sans l'autre laisse
      //  croire qu'un séjour de six mois donne dix-huit niveaux.
      if (c.joursParNiveau !== undefined && c.joursParNiveau !== null) {
        const plafond = c.plafond === undefined || c.plafond === null
          ? ""
          : `, jusqu'à ${niveaux(c.plafond)}`;
        dedans.push(
          `<p class="wm-combat__recit">Un niveau tous les ${
            jours(c.joursParNiveau)
          }${plafond}.</p>`,
        );
      }
      if (c.tarif !== undefined && c.tarif !== null) {
        /*  ── « PAR JOUR » DEPUIS LE 18 DÉCEMBRE (0130) ─────────────

            Le tarif était une somme forfaitaire par séjour ; c'est
            maintenant un prix par JOUR de garde. Écrire « Tarif :
            100 ₽ » sans le dire laisserait croire qu'un séjour de
            trois mois coûte cent pokédollars.

            ET ON DIT QUAND ÇA COMMENCE À COURIR, parce que la règle
            n'est pas devinable : rien n'est dû tant qu'aucun niveau
            n'est tombé.  */
        dedans.push(
          `<p class="wm-combat__recit">Tarif : ${
            pokedollars(c.tarif)
          } par jour de garde, payés à la reprise — rien tant qu'il n'a pas gagné de niveau.</p>`,
        );
      }
      //  CHEZ UN GÉRANT, LE SÉJOUR N'A PAS COMMENCÉ. C'est la seule
      //  attente de toute la pension, et elle n'est pas celle du
      //  staff : il faut que le gérant prenne.
      dedans.push(
        `<p class="wm-combat__appel">${
          c.publique === false
            ? "Le séjour commencera quand le gérant l'aura pris."
            : "Reprends-le quand tu veux : il n'y a personne à attendre."
        }</p>`,
      );
      break;
    }

    case "pris": {
      dedans.push(
        `<p class="wm-combat__titre">Le séjour de ${nom === "" ? "ton Pokémon" : nom} commence${
          ou === "" ? "" : ` ${ou}`
        }.</p>`,
      );
      if (c.joursParNiveau !== undefined && c.joursParNiveau !== null) {
        dedans.push(
          `<p class="wm-combat__recit">Un niveau tous les ${
            jours(c.joursParNiveau)
          } à partir d'aujourd'hui.</p>`,
        );
      }
      break;
    }

    case "rendu": {
      dedans.push(
        `<p class="wm-combat__titre">${nom === "" ? "Ton Pokémon" : nom} sort de pension.</p>`,
      );
      //  LE COMPTE, EN ENTIER : combien de jours, combien de niveaux,
      //  combien payé. C'est exactement ce que `rendre_pension` a
      //  calculé, et le joueur doit pouvoir le refaire de tête.
      if (
        c.jours !== undefined && c.jours !== null &&
        c.niveaux !== undefined && c.niveaux !== null
      ) {
        dedans.push(
          `<p class="wm-combat__recit">${jours(c.jours)} de séjour, ${
            niveaux(c.niveaux)
          } gagné${c.niveaux > 1 ? "s" : ""}.</p>`,
        );
      }
      if (c.niveau !== undefined && c.niveau !== null) {
        dedans.push(
          `<p class="wm-combat__recit">Il revient au niveau ${c.niveau}.</p>`,
        );
      }
      //  ── ZÉRO NIVEAU, ZÉRO POKÉDOLLAR ────────────────────────────
      //
      //  La règle de la 0065 — « on paie ce qu'on a obtenu » — et elle
      //  se dit, sinon un joueur qui reprend trop tôt croit à une
      //  erreur de caisse.
      if (c.paye !== undefined && c.paye !== null) {
        dedans.push(
          `<p class="wm-combat__recit">${
            c.paye === 0
              ? "Rien à payer : aucun niveau gagné."
              : `Payé : ${pokedollars(c.paye)}.`
          }</p>`,
        );
      }
      dedans.push(
        '<p class="wm-combat__appel">Il est dans ta boîte ; remets-le dans ' +
          "ton équipe depuis ton carnet de bord.</p>",
      );
      break;
    }

    case "ouverte": {
      dedans.push('<p class="wm-combat__titre">Ta pension est ouverte.</p>');
      if (c.tarif !== undefined && c.tarif !== null) {
        dedans.push(
          `<p class="wm-combat__recit">Tarif : ${
            pokedollars(c.tarif)
          } par jour de garde, que tu touches à la reprise.</p>`,
        );
      }
      if (c.joursParNiveau !== undefined && c.joursParNiveau !== null) {
        const plafond = c.plafond === undefined || c.plafond === null
          ? ""
          : `, jusqu'à ${niveaux(c.plafond)}`;
        dedans.push(
          `<p class="wm-combat__recit">Un niveau tous les ${
            jours(c.joursParNiveau)
          }${plafond}.</p>`,
        );
      }
      //  CE QU'IL LUI RESTE À FAIRE, et c'est le seul geste de toute la
      //  pension qui demande quelqu'un en face.
      dedans.push(
        '<p class="wm-combat__appel">Les dépôts attendent que tu les prennes.</p>',
      );
      break;
    }
  }

  //  LE SURTITRE RESTE AU-DESSUS DU BANDEAU : il nomme l'encadré, pas
  //  le Pokémon. Le glisser dans l'écrin le ferait lire comme une
  //  légende de l'image.
  const [surtitre, ...reste] = dedans;
  return joindre([
    ...annoncer("pension", PHRASES[p.quoi]),
    enveloppe("pension", [surtitre, ...enEcrin(sprite, reste)]),
  ]);
}

/** Les quatre gestes que ce fichier sait écrire. Si la base en rend un
 *  autre, l'adaptateur lève — mieux vaut un accusé qui reste en file
 *  qu'un message vide posté dans un sujet. */
export const GESTES = ["confie", "pris", "rendu", "ouverte"] as const;

export type Geste = typeof GESTES[number];
